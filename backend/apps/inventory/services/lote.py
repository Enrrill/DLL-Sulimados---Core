"""Lotes, consumo por medición, desperdicio y estados (RF-18..20, 22).

Dominio de Gaby. Implementación en el Hito 1; las firmas públicas
quedan definidas aquí desde el Hito 0 como contrato para el equipo.

Los saldos de stock se operan exclusivamente vía la fachada
``backend.apps.inventory.services`` con import diferido (evita el
ciclo con ``services/__init__.py``, que importa este módulo primero).
"""

from decimal import Decimal

from django.core.exceptions import PermissionDenied
from django.db import IntegrityError, transaction
from django.db.models import QuerySet
from django.utils import timezone

from backend.apps.inventory.choices import EstadoLote, Moneda
from backend.apps.inventory.models import Lote, MovimientoStock
from backend.apps.inventory.permissions import (
    acceso_local_permitido,
    locales_operables,
)

ORIGENES_LOTE = ("DIRECTA", "COMPRA", "TRANSFERENCIA", "DEVOLUCION")

_ESTADOS_NO_CONSUMIBLES = (EstadoLote.VENCIDO, EstadoLote.DESPERDICIO)


def _validar_positivo(cantidad) -> Decimal:
    """Convierte a Decimal y exige un valor estrictamente positivo.

    Lanza:
        ValueError si la cantidad no es positiva.
    """
    cantidad = Decimal(str(cantidad))
    if cantidad <= 0:
        raise ValueError("La cantidad debe ser un valor positivo.")
    return cantidad


def _validar_origen(origen) -> None:
    """Valida el origen de la entrada contra ``ORIGENES_LOTE``.

    Lanza:
        ValueError si el origen no está admitido.
    """
    if origen not in ORIGENES_LOTE:
        raise ValueError(
            f"Origen no admitido: {origen}. Use uno de {ORIGENES_LOTE}."
        )


def _validar_alcance(usuario, local) -> None:
    """Valida el alcance multi-local del usuario sobre el local (RF-16).

    Recibe:
        usuario: autenticado; si es None se omite la validación
            (llamada interna de otro servicio sin bitácora).
        local: local de operación del lote.

    Lanza:
        PermissionDenied si el usuario no opera ese local.
    """
    if usuario is not None and not acceso_local_permitido(usuario, local):
        raise PermissionDenied(f"Sin acceso al local {local.codigo}.")


def _es_vencido(lote) -> bool:
    """Indica si el lote superó su ``fecha_vencimiento`` (RF-19)."""
    return bool(
        lote.fecha_vencimiento
        and lote.fecha_vencimiento < timezone.localdate()
    )


def _referencia_entrada(lote, origen, referencia="") -> str:
    """Compone la referencia trazable de una entrada (máx. 100 caracteres)."""
    partes = [lote.numero_lote, origen]
    if referencia:
        partes.append(referencia)
    return " | ".join(partes)[:100]


def _alimentar_valorizacion(
    *, material, local, cantidad, costo_unitario, moneda,
) -> None:
    """Gancho RF-23: recalcula el costo promedio del material (RF-23).

    Recibe:
        material: ``catalog.Material`` que ingresó.
        local: local donde se valúa.
        cantidad: medida o unidades ingresadas.
        costo_unitario: costo por unidad de la entrada.
        moneda: ``USD`` o ``VES``.

    Nota:
        Mientras ``valorizacion.py`` sea stub (Pablo, Hito 1) lanza
        ``NotImplementedError`` y el gancho se omite; se activa solo
        cuando el dominio esté implementado (Hito 2).
    """
    from backend.apps.inventory.services import actualizar_costo_promedio

    try:
        actualizar_costo_promedio(
            material=material,
            local=local,
            cantidad_entrante=cantidad,
            costo_unitario=costo_unitario,
            moneda=moneda,
        )
    except NotImplementedError:
        pass


def listar_lotes(
    usuario, *, local=None, material=None, estado=None, vencimiento=None,
) -> QuerySet:
    """Devuelve los lotes visibles por el usuario con sus filtros (RF-18).

    Recibe:
        usuario: usuario autenticado; su ``local`` y ``es_global``
            determinan el alcance por defecto (RF-16).
        local: local específico a filtrar (requiere alcance permitido).
        material: ``catalog.Material`` a filtrar.
        estado: valor de ``EstadoLote`` a filtrar.
        vencimiento: extensión del contrato para los endpoints;
            ``vencido``, ``vigente`` o ``sin_fecha``.

    Retorna:
        QuerySet de ``Lote`` acotado al alcance del usuario.

    Lanza:
        PermissionDenied si no opera el local pedido.
        ValueError si ``estado`` o ``vencimiento`` no están admitidos.
    """
    if local is not None and not acceso_local_permitido(usuario, local):
        raise PermissionDenied(f"Sin acceso al local {local.codigo}.")
    qs = Lote.objects.filter(
        local__in=locales_operables(usuario), activo=True
    ).select_related("local", "material")
    if local is not None:
        qs = qs.filter(local=local)
    if material is not None:
        qs = qs.filter(material=material)
    if estado is not None:
        if estado not in EstadoLote.values:
            raise ValueError(
                f"Estado no admitido: {estado}. "
                f"Use uno de {tuple(EstadoLote.values)}."
            )
        qs = qs.filter(estado=estado)
    if vencimiento is not None:
        hoy = timezone.localdate()
        if vencimiento == "vencido":
            qs = qs.filter(fecha_vencimiento__lt=hoy)
        elif vencimiento == "vigente":
            qs = qs.filter(fecha_vencimiento__gte=hoy)
        elif vencimiento == "sin_fecha":
            qs = qs.filter(fecha_vencimiento__isnull=True)
        else:
            raise ValueError(
                "Filtro de vencimiento no admitido: "
                f"{vencimiento}. Use vencido, vigente o sin_fecha."
            )
    return qs


@transaction.atomic
def crear_lote(
    *, material, local, numero_lote, cantidad, costo_unitario,
    moneda="USD", fecha_vencimiento=None, origen="DIRECTA", usuario=None,
) -> Lote:
    """Crea un lote con su entrada trazable y lo suma al stock (RF-18).

    Recibe:
        material: ``catalog.Material`` del lote.
        local: local de ingreso.
        numero_lote: código único del lote.
        cantidad: longitud o unidades iniciales.
        costo_unitario: costo por unidad en ``moneda``.
        moneda: ``USD`` o ``VES``.
        fecha_vencimiento: opcional; habilita estado descartable.
        origen: ``DIRECTA``, ``COMPRA``, ``TRANSFERENCIA`` o ``DEVOLUCION``.
        usuario: reservado para la bitácora (Hito 2).

    Efecto:
        Suma ``cantidad`` al stock del local vía ``entrada_a_stock()``
        (fachada) y dispara el gancho RF-23 de valorización. Los
        materiales continuos registran ``longitud_inicial`` y
        ``longitud_actual``; los contables dejan ``longitud_*`` en NULL
        porque su saldo vive en ``Stock``.

    Retorna:
        El ``Lote`` creado.

    Lanza:
        ValueError si el número de lote ya existe o los datos no son
        válidos. PermissionDenied sin alcance sobre el local.
    """
    from backend.apps.inventory.services import entrada_a_stock

    _validar_alcance(usuario, local)
    _validar_origen(origen)
    cantidad = _validar_positivo(cantidad)
    costo_unitario = Decimal(str(costo_unitario))
    if costo_unitario < 0:
        raise ValueError("El costo unitario no puede ser negativo.")
    if moneda not in Moneda.values:
        raise ValueError(f"Moneda no admitida: {moneda}.")
    if Lote.objects.filter(numero_lote=numero_lote).exists():
        raise ValueError(f"Ya existe un lote con el número {numero_lote}.")

    es_continuo = bool(material.es_continuo)
    try:
        lote = Lote.objects.create(
            material=material,
            local=local,
            numero_lote=numero_lote,
            longitud_inicial=cantidad if es_continuo else None,
            longitud_actual=cantidad if es_continuo else None,
            costo_unitario=costo_unitario,
            moneda=moneda,
            fecha_vencimiento=fecha_vencimiento,
            estado=EstadoLote.DISPONIBLE,
        )
    except IntegrityError as exc:
        raise ValueError(
            f"Ya existe un lote con el número {numero_lote}."
        ) from exc
    entrada_a_stock(
        local,
        cantidad,
        material=material,
        referencia=_referencia_entrada(lote, origen),
        usuario=usuario,
    )
    _alimentar_valorizacion(
        material=material,
        local=local,
        cantidad=cantidad,
        costo_unitario=costo_unitario,
        moneda=moneda,
    )
    return lote


@transaction.atomic
def entrada_lote(
    lote, *, cantidad, referencia="", origen="DIRECTA", usuario=None,
    afectar_longitud_inicial=True,
) -> Lote:
    """Incrementa un lote existente con una entrada trazable (RF-18).

    Recibe:
        lote: lote a incrementar.
        cantidad: medida o unidades ingresadas (positiva).
        referencia: documento que origina la entrada.
        origen: ``DIRECTA``, ``COMPRA``, ``TRANSFERENCIA`` o ``DEVOLUCION``.
        usuario: reservado para la bitácora (Hito 2).
        afectar_longitud_inicial: si es ``False`` sólo incrementa
            ``longitud_actual``. Las devoluciones por rechazo de una
            transferencia usan ``False`` porque la longitud inicial
            física del lote no cambió.

    Efecto:
        En materiales continuos suma ``cantidad`` a ``longitud_actual``
        (y a ``longitud_inicial`` cuando corresponde); en todos los
        casos suma al stock del local vía ``entrada_a_stock()`` (fachada)
        y dispara el gancho RF-23 de valorización.

    Retorna:
        El ``Lote`` actualizado.

    Lanza:
        ValueError si la cantidad o el origen no son válidos.
        PermissionDenied sin alcance sobre el local del lote.
    """
    from backend.apps.inventory.services import entrada_a_stock

    _validar_alcance(usuario, lote.local)
    _validar_origen(origen)
    cantidad = _validar_positivo(cantidad)
    if lote.material.es_continuo:
        lote.longitud_actual = (lote.longitud_actual or 0) + cantidad
        campos = ["longitud_actual", "actualizado_en"]
        if afectar_longitud_inicial:
            lote.longitud_inicial = (lote.longitud_inicial or 0) + cantidad
            campos.append("longitud_inicial")
        lote.save(update_fields=campos)
    entrada_a_stock(
        lote.local,
        cantidad,
        material=lote.material,
        referencia=_referencia_entrada(lote, origen, referencia),
        usuario=usuario,
    )
    _alimentar_valorizacion(
        material=lote.material,
        local=lote.local,
        cantidad=cantidad,
        costo_unitario=lote.costo_unitario,
        moneda=lote.moneda,
    )
    return lote


def consumir_lote(
    lote, *, cantidad, usuario=None, referencia="",
) -> MovimientoStock:
    """Descuenta del lote la cantidad consumida por medición (RF-19).

    Recibe:
        lote: lote del que se consume (continuo por longitud,
            contable por unidades).
        cantidad: medida consumida; nunca mayor que el saldo.
        usuario: reservado para la bitácora (Hito 2).
        referencia: orden u operación que origina el consumo.

    Efecto:
        Los lotes continuos descuentan ``longitud_actual``; todos los
        casos generan la salida de stock y el ``MovimientoStock`` vía
        ``salida_de_stock()`` (fachada). Un lote con fecha vencida queda
        marcado ``VENCIDO`` (descartable automático, RF-19).

    Retorna:
        El ``MovimientoStock`` de salida generado.

    Lanza:
        ValueError si el saldo del lote o del stock es insuficiente, o
        si el lote está vencido o marcado ``DESPERDICIO``.
        PermissionDenied sin alcance sobre el local del lote.
    """
    from backend.apps.inventory.services import salida_de_stock

    _validar_alcance(usuario, lote.local)
    cantidad = _validar_positivo(cantidad)
    if lote.estado in _ESTADOS_NO_CONSUMIBLES:
        raise ValueError(
            f"El lote {lote.numero_lote} no es consumible "
            f"(estado {lote.estado})."
        )
    if _es_vencido(lote):
        # Se marca fuera de la transacción: el raise posterior no debe
        # deshacer el estado descartable (RF-19).
        lote.estado = EstadoLote.VENCIDO
        lote.save(update_fields=["estado", "actualizado_en"])
        raise ValueError(
            f"El lote {lote.numero_lote} está vencido; "
            "quedó marcado como descartable."
        )

    with transaction.atomic():
        lote = Lote.objects.select_for_update().get(pk=lote.pk)
        if lote.estado in _ESTADOS_NO_CONSUMIBLES:
            raise ValueError(
                f"El lote {lote.numero_lote} no es consumible "
                f"(estado {lote.estado})."
            )
        if _es_vencido(lote):
            raise ValueError(
                f"El lote {lote.numero_lote} está vencido; "
                "quedó marcado como descartable."
            )
        if lote.material.es_continuo:
            disponible = lote.longitud_actual
            if disponible is None or disponible < cantidad:
                raise ValueError(
                    f"Saldo del lote {lote.numero_lote} insuficiente: "
                    f"disponible={disponible}, requerido={cantidad}."
                )
            lote.longitud_actual = disponible - cantidad
            lote.save(update_fields=["longitud_actual", "actualizado_en"])

        ref = (
            referencia[:100] if referencia
            else f"{lote.numero_lote} | CONSUMO"
        )
        return salida_de_stock(
            lote.local,
            cantidad,
            material=lote.material,
            referencia=ref,
            usuario=usuario,
        )


@transaction.atomic
def marcar_desperdicio(lote, *, motivo, cantidad=None, usuario=None) -> Lote:
    """Marca el sobrante no aprovechable de un lote como desperdicio
    (RF-20), lo descuenta del stock y consolida su estado.

    Recibe:
        lote: lote con sobrante bajo el mínimo aprovechable.
        motivo: causa del desperdicio; se persiste en
            ``motivo_desperdicio``.
        cantidad: unidades a descartar. En materiales continuos se
            asume todo el saldo remanente cuando se omite; en
            materiales no continuos es obligatoria.
        usuario: reservado para la bitácora (Hito 2).

    Efecto:
        Descuenta la cantidad descartada del saldo del local y registra
        un ``MovimientoStock`` de tipo ``SALIDA`` con la referencia
        ``DESPERDICIO``. Consolida ``estado = DESPERDICIO`` y el motivo.

    Retorna:
        El ``Lote`` con su estado consolidado.

    Lanza:
        ValueError si el motivo está vacío, si la cantidad no es válida,
        si el lote ya está marcado como desperdicio o si el saldo es
        insuficiente.
        PermissionDenied sin alcance sobre el local del lote.
    """
    from backend.apps.inventory.services import salida_de_stock

    _validar_alcance(usuario, lote.local)
    motivo = (motivo or "").strip()
    if not motivo:
        raise ValueError("Debe indicar el motivo del desperdicio.")
    bloqueado = Lote.objects.select_for_update().get(pk=lote.pk)
    if bloqueado.estado == EstadoLote.DESPERDICIO:
        raise ValueError(
            f"El lote {bloqueado.numero_lote} ya está marcado como "
            "desperdicio."
        )

    if bloqueado.material.es_continuo:
        disponible = bloqueado.longitud_actual or Decimal("0")
        if cantidad is None:
            cantidad_descartada = disponible
        else:
            cantidad_descartada = _validar_positivo(cantidad)
            if cantidad_descartada > disponible:
                raise ValueError(
                    f"Saldo del lote {bloqueado.numero_lote} insuficiente: "
                    f"disponible={disponible}, requerido="
                    f"{cantidad_descartada}."
                )
        campos = ["estado", "motivo_desperdicio", "actualizado_en"]
        if cantidad_descartada > 0:
            salida_de_stock(
                bloqueado.local,
                cantidad_descartada,
                material=bloqueado.material,
                referencia=(
                    f"DESPERDICIO | {bloqueado.numero_lote} | {motivo}"[:100]
                ),
                usuario=usuario,
            )
            bloqueado.longitud_actual = disponible - cantidad_descartada
            campos.append("longitud_actual")
    else:
        if cantidad is None:
            raise ValueError(
                "Para materiales no continuos indique la cantidad a "
                "descartar."
            )
        cantidad_descartada = _validar_positivo(cantidad)
        salida_de_stock(
            bloqueado.local,
            cantidad_descartada,
            material=bloqueado.material,
            referencia=(
                f"DESPERDICIO | {bloqueado.numero_lote} | {motivo}"[:100]
            ),
            usuario=usuario,
        )
        campos = ["estado", "motivo_desperdicio", "actualizado_en"]

    bloqueado.estado = EstadoLote.DESPERDICIO
    bloqueado.motivo_desperdicio = motivo
    bloqueado.save(update_fields=campos)
    lote.estado = bloqueado.estado
    lote.motivo_desperdicio = bloqueado.motivo_desperdicio
    lote.longitud_actual = bloqueado.longitud_actual
    return bloqueado


@transaction.atomic
def cambiar_estado_lote(lote, *, estado, usuario=None) -> Lote:
    """Cambia el estado híbrido del lote (RF-22): consignado, en
    tránsito, reservado, dañado o vencido.

    Recibe:
        lote: lote a actualizar.
        estado: valor de ``EstadoLote`` distinto de ``DESPERDICIO``.
        usuario: reservado para la bitácora (Hito 2).

    Efecto:
        Persiste el nuevo estado. El desperdicio se consolida solo con
        ``marcar_desperdicio()`` y es irreversible.

    Retorna:
        El ``Lote`` actualizado.

    Lanza:
        ValueError si el estado no está admitido, si es ``DESPERDICIO``
        o si el lote ya está consolidado como desperdicio.
        PermissionDenied sin alcance sobre el local del lote.
    """
    _validar_alcance(usuario, lote.local)
    if estado not in EstadoLote.values:
        raise ValueError(
            f"Estado no admitido: {estado}. "
            f"Use uno de {tuple(EstadoLote.values)}."
        )
    if estado == EstadoLote.DESPERDICIO:
        raise ValueError(
            "Use marcar_desperdicio() para consolidar el "
            "desperdicio con su motivo."
        )
    if lote.estado == EstadoLote.DESPERDICIO:
        raise ValueError(
            "El desperdicio es un estado consolidado e irreversible."
        )
    lote.estado = estado
    lote.save(update_fields=["estado", "actualizado_en"])
    return lote
