"""Servicios de órdenes de producción y cierre con costeo (RF-30, RF-35).

Dominio de Gaby: creación de órdenes (desde pedido o directas), transición
de ciclo de vida y cierre con cálculo de costo real e ingreso a stock.

Limitaciones documentadas:
    * Los consumos sobre ``Stock`` no aportan al ``costo_materiales`` porque
      ``inventory.Stock`` no guarda costo; solo se costean los consumos con
      ``Lote`` (que sí tiene ``costo_unitario`` y ``moneda``). Mejora futura:
      exponer en ``inventory.services`` el costo promedio por material/local.
    * ``costo_horas`` depende de ``tarifa_hora`` (o del setting opcional
      ``PRODUCCION_TARIFA_HORA``). Sin tarifa se registra ``0``.
"""

from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

from django.conf import settings
from django.core.exceptions import ObjectDoesNotExist, PermissionDenied
from django.db import IntegrityError, transaction
from django.db.models import Prefetch, Q
from django.utils import timezone

from backend.apps.audit.choices import AccionAuditoria
from backend.apps.core.choices import TipoComprobante
from backend.apps.core.models import ContadorCorrelativo, TasaCambio
from backend.apps.inventory.services import entrada_a_stock
from backend.apps.production.choices import (
    EstadoOrdenProduccion,
    EstadoPasoProduccion,
    Moneda,
)
from backend.apps.production.models import (
    ConsumoMaterial,
    OrdenProduccion,
    PasoProduccion,
)
from backend.apps.production.permissions import (
    acceso_local_permitido,
    locales_operables,
)

_CENTAVOS = Decimal("0.01")
_ESTADOS_SIN_MODIFICACION = (
    EstadoOrdenProduccion.TERMINADA,
    EstadoOrdenProduccion.ANULADA,
)


# ============================================================
# Helpers
# ============================================================


def _a_decimal(valor, campo):
    """Convierte un valor a ``Decimal`` finito con mensaje de error claro.

    Lanza:
        ValueError si el valor no es numérico o no es finito.
    """
    try:
        numero = Decimal(str(valor))
    except (InvalidOperation, TypeError, ValueError) as exc:
        raise ValueError(f"{campo} debe ser un valor numérico.") from exc
    if not numero.is_finite():
        raise ValueError(f"{campo} debe ser un valor numérico finito.")
    return numero


def _validar_alcance(usuario, local, accion):
    """Valida el alcance multi-local del usuario sobre un local.

    Lanza:
        PermissionDenied si el usuario no puede operar ese local.
    """
    if usuario is not None and not acceso_local_permitido(usuario, local):
        raise PermissionDenied(f"Sin acceso al local {local.codigo} para {accion}.")


def _orden_bloqueada(orden):
    """Reobtiene la orden con bloqueo de fila para operar sin carreras."""
    return OrdenProduccion.objects.select_for_update().get(pk=orden.pk)


def _validar_acceso_orden(usuario, orden, accion):
    """Valida que el usuario pueda ver u operar la orden.

    El alcance se cumple si el usuario opera el local de origen o alguno de
    los locales de la ruta de pasos activa.
    """
    if usuario is None:
        return
    locales = locales_operables(usuario)
    if locales.filter(pk=orden.local_origen_id).exists():
        return
    if orden.pasos.filter(local__in=locales, activo=True).exists():
        return
    raise PermissionDenied(
        f"Sin acceso a la orden {orden.codigo} para {accion}."
    )


def _validar_orden_abierta(orden):
    """Impide operar sobre una orden terminada o anulada.

    Lanza:
        ValueError si la orden ya no admite cambios.
    """
    if not orden.activo:
        raise ValueError(f"La orden {orden.codigo} está dada de baja.")
    if orden.estado in _ESTADOS_SIN_MODIFICACION:
        raise ValueError(
            f"La orden {orden.codigo} está en estado {orden.estado}."
        )


def _registrar_evento_auditoria(
    *,
    usuario,
    local,
    accion,
    entidad_id,
    entidad="OrdenProduccion",
    datos_antes=None,
    datos_despues=None,
):
    """Registra un evento en ``audit`` mediante un hook desacoplado (RF-43).

    Nota:
        Mientras ``audit.services`` no exista, el hook no hace nada y no
        bloquea la operación de producción.
    """
    try:
        from backend.apps.audit.services import registrar_evento
    except ImportError:
        return
    try:
        registrar_evento(
            modulo="production",
            usuario=usuario,
            local=local,
            accion=accion,
            entidad=entidad,
            entidad_id=entidad_id,
            datos_antes=datos_antes,
            datos_despues=datos_despues,
        )
    except NotImplementedError:
        return


def _auditar_transicion(orden, usuario, estado_antes):
    """Audita un cambio de estado de la orden con su antes/después."""
    _registrar_evento_auditoria(
        usuario=usuario,
        local=orden.local_origen,
        accion=AccionAuditoria.UPDATE,
        entidad_id=orden.pk,
        datos_antes={"estado": estado_antes},
        datos_despues={"estado": orden.estado},
    )


def _tasa_vigente():
    """Devuelve la tasa USD→Bs vigente o lanza ValueError si no existe."""
    tasa = TasaCambio.obtener_vigente()
    if tasa is None:
        raise ValueError(
            "No hay tasa de cambio vigente para convertir montos entre "
            "USD y VES."
        )
    if tasa.dolares_a_bs <= 0:
        raise ValueError("La tasa de cambio vigente no es válida.")
    return tasa.dolares_a_bs


def _convertir(monto, desde, hacia):
    """Convierte un monto entre ``USD`` y ``VES`` usando la tasa vigente.

    Lanza:
        ValueError si la moneda no es válida o falta la tasa de cambio.
    """
    monto = _a_decimal(monto, "monto")
    if desde == hacia:
        return monto
    if desde not in Moneda.values or hacia not in Moneda.values:
        raise ValueError(f"Moneda no admitida: {desde} -> {hacia}.")
    tasa = _tasa_vigente()
    if desde == Moneda.VES and hacia == Moneda.USD:
        return monto / tasa
    if desde == Moneda.USD and hacia == Moneda.VES:
        return monto * tasa
    raise ValueError(f"Conversión no admitida: {desde} -> {hacia}.")


def _codigo_orden(numero, local):
    """Compone un código globalmente único a partir del correlativo local."""
    return f"{local.codigo}-{numero}"


def _resolver_pedido(usuario, pedido_venta_id):
    """Valida el pedido de venta y coordina su paso a producción.

    Si el pedido está ``CONFIRMADO`` se envía a producción; si ya está
    ``EN_PRODUCCION`` se acepta; cualquier otro estado es un error.

    Retorna:
        Instancia ``PedidoVenta`` o None si no se indicó pedido.

    Lanza:
        ValueError si el identificador no existe o el estado no es apto.
    """
    if pedido_venta_id in (None, ""):
        return None

    from backend.apps.sales.choices import EstadoPedido
    from backend.apps.sales.services import enviar_a_produccion, obtener_pedido

    try:
        identificador = int(pedido_venta_id)
    except (TypeError, ValueError) as exc:
        raise ValueError("El identificador del pedido no es válido.") from exc
    try:
        pedido = obtener_pedido(usuario, identificador)
    except ObjectDoesNotExist as exc:
        raise ValueError("El pedido de venta indicado no existe.") from exc

    if pedido.estado == EstadoPedido.CONFIRMADO:
        pedido = enviar_a_produccion(pedido, usuario=usuario)
    elif pedido.estado != EstadoPedido.EN_PRODUCCION:
        raise ValueError(
            f"El pedido no está apto para producción (estado {pedido.estado})."
        )
    return pedido


def _calcular_costo_materiales(orden, moneda):
    """Suma el costo de los consumos con lote, convertido a ``moneda``.

    Los consumos sobre ``Stock`` aportan cero porque el modelo no guarda
    costo unitario (limitación documentada en el módulo).

    Retorna:
        ``Decimal`` cuantizado a 2 decimales.
    """
    consumos = ConsumoMaterial.objects.filter(
        paso__orden_produccion=orden,
        paso__activo=True,
        activo=True,
    ).select_related("lote")
    total = Decimal("0")
    for consumo in consumos:
        if consumo.lote_id is None:
            continue
        costo = consumo.cantidad_consumida * consumo.lote.costo_unitario
        total += _convertir(costo, consumo.lote.moneda, moneda)
    return total.quantize(_CENTAVOS, rounding=ROUND_HALF_UP)


def _resolver_tarifa(tarifa_hora):
    """Resuelve la tarifa horaria explícita o la configurada por settings.

    La tarifa se expresa en la misma moneda del cierre. Si no se provee ni
    existe ``PRODUCCION_TARIFA_HORA`` se asume ``0``.

    Lanza:
        ValueError si la tarifa no es numérica o es negativa.
    """
    if tarifa_hora is None:
        tarifa_hora = getattr(settings, "PRODUCCION_TARIFA_HORA", 0)
    tarifa = _a_decimal(tarifa_hora, "tarifa_hora")
    if tarifa < 0:
        raise ValueError("La tarifa por hora no puede ser negativa.")
    return tarifa


# ============================================================
# API pública
# ============================================================


def listar_ordenes(
    usuario, *, local=None, estado=None, pedido_venta_id=None, search=None
):
    """Lista órdenes de producción visibles según alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        local: ``Local`` opcional (origen o paso en la ruta).
        estado: Valor de ``EstadoOrdenProduccion`` opcional.
        pedido_venta_id: Filtro por ID de ``PedidoVenta``.
        search: Búsqueda por código o SKU/nombre de variante.

    Retorna:
        QuerySet de ``OrdenProduccion``.

    Lanza:
        PermissionDenied si se filtra por un local no operable.
        ValueError si el estado o el identificador no son válidos.
    """
    locales = locales_operables(usuario)
    qs = (
        OrdenProduccion.objects.filter(activo=True)
        .filter(Q(local_origen__in=locales) | Q(pasos__local__in=locales))
        .distinct()
        .select_related("variante", "variante__producto", "local_origen")
    )

    if local is not None:
        _validar_alcance(usuario, local, "consultar órdenes")
        qs = qs.filter(
            Q(local_origen=local) | Q(pasos__local=local)
        ).distinct()
    if estado:
        if estado not in EstadoOrdenProduccion.values:
            raise ValueError(f"Estado de orden no admitido: {estado}.")
        qs = qs.filter(estado=estado)
    if pedido_venta_id not in (None, ""):
        try:
            pedido_venta_id = int(pedido_venta_id)
        except (TypeError, ValueError) as exc:
            raise ValueError(
                "El identificador del pedido no es válido."
            ) from exc
        qs = qs.filter(pedido_venta_id=pedido_venta_id)
    if search:
        termino = search.strip()
        qs = qs.filter(
            Q(codigo__icontains=termino)
            | Q(variante__sku__icontains=termino)
            | Q(variante__producto__nombre__icontains=termino)
        )
    return qs


def obtener_orden(usuario, orden_id):
    """Obtiene una orden con sus pasos precargados validando scope local.

    Recibe:
        usuario: Usuario autenticado.
        orden_id: Identificador de la ``OrdenProduccion``.

    Retorna:
        Instancia ``OrdenProduccion``.

    Lanza:
        ``OrdenProduccion.DoesNotExist`` si no existe o está dada de baja.
        PermissionDenied si la orden está fuera del alcance del usuario.
    """
    orden = (
        OrdenProduccion.objects.select_related(
            "variante",
            "variante__producto",
            "local_origen",
        )
        .prefetch_related(
            Prefetch(
                "pasos",
                queryset=PasoProduccion.objects.filter(activo=True)
                .select_related("local", "trabajador")
                .order_by("orden_paso"),
            )
        )
        .get(pk=orden_id, activo=True)
    )
    _validar_acceso_orden(usuario, orden, "consultar órdenes")
    return orden


@transaction.atomic
def crear_orden(
    usuario,
    *,
    variante,
    cantidad,
    local_origen,
    pedido_venta_id=None,
    fecha_limite=None,
    pasos=None,
):
    """Crea una ``OrdenProduccion`` (directa o vinculada a pedido) y su ruta.

    Recibe:
        usuario: Usuario autenticado.
        variante: Instancia ``catalog.VarianteProducto``.
        cantidad: Cantidad positiva a producir.
        local_origen: Instancia ``core.Local``.
        pedido_venta_id: ID opcional de ``sales.PedidoVenta``.
        fecha_limite: Fecha límite opcional.
        pasos: Lista opcional de diccionarios para crear ``PasoProduccion``.

    Retorna:
        Instancia ``OrdenProduccion`` creada.

    Lanza:
        PermissionDenied si el usuario no opera el local de origen.
        ValueError si los datos son inválidos o el pedido no es apto.
    """
    _validar_alcance(usuario, local_origen, "crear órdenes")
    if variante is None:
        raise ValueError("Debe indicar la variante a producir.")
    cantidad = _a_decimal(cantidad, "cantidad")
    if cantidad <= 0:
        raise ValueError("La cantidad debe ser un valor positivo.")

    pedido = _resolver_pedido(usuario, pedido_venta_id)
    numero = ContadorCorrelativo.obtener_siguiente(
        TipoComprobante.ORDEN_PRODUCCION, local_origen
    )
    try:
        orden = OrdenProduccion.objects.create(
            codigo=_codigo_orden(numero, local_origen),
            pedido_venta_id=pedido.pk if pedido is not None else None,
            variante=variante,
            cantidad=cantidad,
            local_origen=local_origen,
            fecha_limite=fecha_limite,
        )
    except IntegrityError as exc:
        raise ValueError(
            "No se pudo generar un código único para la orden."
        ) from exc

    if pasos:
        from backend.apps.production.services.paso import agregar_paso

        for datos_paso in pasos:
            datos_paso = dict(datos_paso)
            agregar_paso(orden, usuario=usuario, **datos_paso)

    _registrar_evento_auditoria(
        usuario=usuario,
        local=local_origen,
        accion=AccionAuditoria.INSERT,
        entidad_id=orden.pk,
        datos_despues={
            "codigo": orden.codigo,
            "estado": orden.estado,
            "pedido_venta_id": orden.pedido_venta_id,
        },
    )
    return orden


@transaction.atomic
def iniciar_orden(orden, *, usuario=None):
    """Pasa una orden de ``CREADA`` a ``EN_PRODUCCION``.

    Recibe:
        orden: Instancia ``OrdenProduccion``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``OrdenProduccion`` actualizada.

    Lanza:
        PermissionDenied sin alcance sobre la orden.
        ValueError si la orden no está en estado ``CREADA``.
    """
    orden = _orden_bloqueada(orden)
    _validar_acceso_orden(usuario, orden, "iniciar órdenes")
    _validar_orden_abierta(orden)
    if orden.estado != EstadoOrdenProduccion.CREADA:
        raise ValueError(
            f"No se puede iniciar una orden en estado {orden.estado}."
        )

    estado_antes = orden.estado
    orden.estado = EstadoOrdenProduccion.EN_PRODUCCION
    orden.save(update_fields=["estado", "actualizado_en"])
    _auditar_transicion(orden, usuario, estado_antes)
    return orden


@transaction.atomic
def cerrar_orden(orden, *, usuario=None, moneda="USD", tarifa_hora=None):
    """Cierra la orden, calcula costos, ingresa producto a stock y notifica.

    Recibe:
        orden: Instancia ``OrdenProduccion`` con todos sus pasos terminados.
        usuario: Usuario autenticado.
        moneda: ``"USD"`` o ``"VES"`` para los costos del cierre.
        tarifa_hora: Costo por hora en la moneda del cierre. Si se omite se
            usa ``settings.PRODUCCION_TARIFA_HORA`` o ``0``.

    Retorna:
        Instancia ``OrdenProduccion`` en estado ``TERMINADA`` con
        ``costo_materiales``, ``costo_horas``, ``costo_total`` y ``fecha_cierre``.

    Lanza:
        PermissionDenied sin alcance sobre la orden.
        ValueError si la orden no es cerrable o faltan datos de costeo.
    """
    orden = _orden_bloqueada(orden)
    _validar_acceso_orden(usuario, orden, "cerrar órdenes")
    _validar_orden_abierta(orden)
    if moneda not in Moneda.values:
        raise ValueError(f"Moneda no admitida: {moneda}.")

    pasos = list(
        orden.pasos.filter(activo=True)
        .select_related("local")
        .order_by("orden_paso")
    )
    if not pasos:
        raise ValueError("La orden no tiene pasos activos para cerrar.")
    pendientes = [
        paso.orden_paso
        for paso in pasos
        if paso.estado != EstadoPasoProduccion.TERMINADO
    ]
    if pendientes:
        raise ValueError(
            "Todos los pasos activos deben estar TERMINADO; pendientes: "
            f"{', '.join(str(numero) for numero in pendientes)}."
        )

    costo_materiales = _calcular_costo_materiales(orden, moneda)
    from backend.apps.production.services import total_horas_orden

    horas = total_horas_orden(orden)
    tarifa = _resolver_tarifa(tarifa_hora)
    costo_horas = (horas * tarifa).quantize(
        _CENTAVOS, rounding=ROUND_HALF_UP
    )
    costo_total = (costo_materiales + costo_horas).quantize(
        _CENTAVOS, rounding=ROUND_HALF_UP
    )

    estado_antes = orden.estado
    orden.estado = EstadoOrdenProduccion.TERMINADA
    orden.moneda = moneda
    orden.costo_materiales = costo_materiales
    orden.costo_horas = costo_horas
    orden.costo_total = costo_total
    orden.fecha_cierre = timezone.now()
    orden.save(
        update_fields=[
            "estado",
            "moneda",
            "costo_materiales",
            "costo_horas",
            "costo_total",
            "fecha_cierre",
            "actualizado_en",
        ]
    )

    ultimo_paso = pasos[-1]
    entrada_a_stock(
        ultimo_paso.local,
        orden.cantidad,
        variante=orden.variante,
        referencia=orden.codigo[:100],
        usuario=usuario,
    )

    if orden.pedido_venta_id is not None:
        from backend.apps.sales.services import (
            marcar_pedido_listo_desde_produccion,
        )

        marcar_pedido_listo_desde_produccion(
            orden.pedido_venta_id, usuario=usuario
        )

    _registrar_evento_auditoria(
        usuario=usuario,
        local=ultimo_paso.local,
        accion=AccionAuditoria.UPDATE,
        entidad_id=orden.pk,
        datos_antes={"estado": estado_antes},
        datos_despues={
            "estado": orden.estado,
            "costo_materiales": str(orden.costo_materiales),
            "costo_horas": str(orden.costo_horas),
            "costo_total": str(orden.costo_total),
            "moneda": orden.moneda,
        },
    )
    return orden


@transaction.atomic
def anular_orden(orden, *, motivo="", usuario=None):
    """Anula una orden de producción no terminada.

    Recibe:
        orden: Instancia ``OrdenProduccion``.
        motivo: Motivo descriptivo opcional para trazabilidad.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``OrdenProduccion`` en estado ``ANULADA``.

    Lanza:
        PermissionDenied sin alcance sobre la orden.
        ValueError si la orden ya está terminada o dada de baja.

    Nota:
        ``OrdenProduccion`` no tiene campo de motivo; el texto se envía al
        hook de auditoría (``datos_despues``) cuando esté disponible.
    """
    orden = _orden_bloqueada(orden)
    _validar_acceso_orden(usuario, orden, "anular órdenes")
    _validar_orden_abierta(orden)

    motivo = (motivo or "").strip()
    if len(motivo) > 200:
        raise ValueError("El motivo no puede superar 200 caracteres.")

    estado_antes = orden.estado
    orden.estado = EstadoOrdenProduccion.ANULADA
    orden.save(update_fields=["estado", "actualizado_en"])
    _registrar_evento_auditoria(
        usuario=usuario,
        local=orden.local_origen,
        accion=AccionAuditoria.UPDATE,
        entidad_id=orden.pk,
        datos_antes={"estado": estado_antes},
        datos_despues={"estado": orden.estado, "motivo": motivo},
    )
    return orden


@transaction.atomic
def actualizar_orden(orden, *, datos, usuario=None):
    """Actualiza datos editables de una orden abierta.

    Solo se permite cambiar ``fecha_limite``; cantidad y variante se fijan
    al crear la orden para no romper el costeo ni la ruta.

    Recibe:
        orden: Instancia ``OrdenProduccion``.
        datos: Diccionario con ``fecha_limite``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``OrdenProduccion`` actualizada.

    Lanza:
        PermissionDenied sin alcance sobre la orden.
        ValueError si la orden está cerrada o hay campos no editables.
    """
    orden = _orden_bloqueada(orden)
    _validar_acceso_orden(usuario, orden, "modificar órdenes")
    _validar_orden_abierta(orden)

    campos_editables = frozenset({"fecha_limite"})
    no_editables = set(datos) - campos_editables
    if no_editables:
        raise ValueError(
            f"Campos no editables: {', '.join(sorted(no_editables))}."
        )

    if "fecha_limite" in datos:
        orden.fecha_limite = datos["fecha_limite"]
    orden.save(update_fields=["fecha_limite", "actualizado_en"])
    return orden
