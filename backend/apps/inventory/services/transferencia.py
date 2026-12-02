"""Ciclo de vida de las guías de transferencia entre locales (RF-21).

Dominio de Luis. Implementa solicitud, despacho, recepción y rechazo de
mercancía entre dos locales aplicando el alcance multi-local (RF-16), las
transiciones del Flujo 4 (docs/05) y la numeración correlativa de guías
(RF-54, docs/07 regla 4).

El saldo de ``inventario.stock`` y el saldo de los lotes se mueven
exclusivamente a través de la fachada de servicios: este módulo nunca
escribe ``Stock`` ni ``Lote`` directamente.
"""

from decimal import Decimal, InvalidOperation

from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.db.models import Prefetch, Q, QuerySet
from django.utils import timezone

from backend.apps.core.choices import TipoComprobante
from backend.apps.core.models import ContadorCorrelativo
from backend.apps.inventory.choices import (
    EstadoGuiaTransferencia,
    EstadoLineaGuia,
    EstadoLote,
)
from backend.apps.inventory.models import (
    GuiaTransferencia,
    LineaGuiaTransferencia,
    Stock,
)
from backend.apps.inventory.permissions import (
    acceso_local_permitido,
    locales_operables,
)

from . import lote as servicio_lote
from .movimientos import entrada_a_stock, salida_de_stock

# ============================================================
# Validaciones compartidas
# ============================================================


def _exigir_alcance(usuario, local, accion):
    """Valida que el usuario pueda operar el local dado (RF-16).

    Lanza:
        PermissionDenied si el local no es operable por el usuario.
    """
    if not acceso_local_permitido(usuario, local):
        raise PermissionDenied(
            f"Sin permiso para {accion} en el local {local.codigo}."
        )


def _exigir_alcance_sobre_guia(usuario, guia, accion):
    """Valida que el usuario opere el origen o el destino de la guía (RF-16).

    Lanza:
        PermissionDenied si no opera ninguno de los dos locales.
    """
    if not (
        acceso_local_permitido(usuario, guia.local_origen)
        or acceso_local_permitido(usuario, guia.local_destino)
    ):
        raise PermissionDenied(
            f"Sin permiso para {accion} la guía {guia.codigo_guia}."
        )


def _validar_linea(*, lote, variante, cantidad, unidad_medida, local_origen):
    """Valida una línea de guía y normaliza su cantidad.

    Retorna:
        La cantidad convertida a ``Decimal``.

    Lanza:
        ValueError si la línea rompe el XOR lote/variante, tiene una
        cantidad no positiva, falta la unidad de medida o el lote no
        pertenece al local de origen.
    """
    if (lote is None) == (variante is None):
        raise ValueError(
            "Cada línea debe referenciar exactamente un lote o una variante."
        )
    try:
        cantidad = Decimal(str(cantidad))
    except (InvalidOperation, TypeError, ValueError):
        raise ValueError("La cantidad de la línea no es un valor válido.")
    if cantidad <= 0:
        raise ValueError("La cantidad de la línea debe ser positiva.")
    if unidad_medida is None:
        raise ValueError("Cada línea requiere su unidad de medida.")
    if lote is not None and lote.local_id != local_origen.id:
        raise ValueError(
            f"El lote {lote.numero_lote} no pertenece al local "
            f"{local_origen.codigo}."
        )
    return cantidad


def _saldo_disponible(local, *, material=None, variante=None):
    """Lee el saldo disponible de un ítem en un local sin modificarlo.

    Retorna:
        La cantidad disponible, o ``0`` si aún no existe el saldo.
    """
    campo = "material" if material is not None else "variante"
    valor = material if material is not None else variante
    stock = Stock.objects.filter(
        local=local, activo=True, **{campo: valor}
    ).first()
    return stock.cantidad_disponible if stock is not None else Decimal("0")


def _lineas_visibles(guia):
    """Devuelve las líneas activas de una guía, con sus relaciones cargadas."""
    return list(
        guia.lineas.filter(activo=True).select_related(
            "lote", "lote__material", "variante", "variante__producto",
            "unidad_medida",
        )
    )


# ============================================================
# Consultas
# ============================================================


def listar_guias(
    usuario, *, estado=None, local=None, fecha_desde=None, fecha_hasta=None
) -> QuerySet:
    """Devuelve las guías visibles por el usuario con sus filtros (RF-21).

    Recibe:
        usuario: usuario autenticado; su ``local`` y ``es_global``
            determinan el alcance por defecto (RF-16).
        estado: estado de la guía a filtrar.
        local: local que sea origen o destino (requiere alcance).
        fecha_desde / fecha_hasta: rango de fecha de creación.

    Retorna:
        QuerySet de ``GuiaTransferencia`` con sus líneas activas.

    Lanza:
        ValueError si el estado no está admitido.
        PermissionDenied si el local pedido no es operable.
    """
    if estado is not None and estado not in EstadoGuiaTransferencia.values:
        raise ValueError(f"Estado de guía no admitido: {estado}.")
    operables = locales_operables(usuario)
    queryset = (
        GuiaTransferencia.objects.filter(
            Q(local_origen__in=operables) | Q(local_destino__in=operables),
            activo=True,
        )
        .select_related("local_origen", "local_destino")
        .prefetch_related(
            Prefetch(
                "lineas",
                queryset=LineaGuiaTransferencia.objects.filter(
                    activo=True
                ).select_related(
                    "lote",
                    "lote__material",
                    "variante",
                    "variante__producto",
                    "unidad_medida",
                ),
                to_attr="lineas_visibles",
            )
        )
    )
    if estado is not None:
        queryset = queryset.filter(estado=estado)
    if local is not None:
        _exigir_alcance(usuario, local, "consultar")
        queryset = queryset.filter(
            Q(local_origen=local) | Q(local_destino=local)
        )
    if fecha_desde is not None:
        queryset = queryset.filter(creado_en__date__gte=fecha_desde)
    if fecha_hasta is not None:
        queryset = queryset.filter(creado_en__date__lte=fecha_hasta)
    return queryset


# ============================================================
# Transiciones
# ============================================================


def _crear_linea(guia, datos, local_origen):
    """Valida y crea una línea pendiente dentro de la guía."""
    lote = datos.get("lote")
    variante = datos.get("variante")
    unidad_medida = datos.get("unidad_medida")
    cantidad = _validar_linea(
        lote=lote,
        variante=variante,
        cantidad=datos.get("cantidad"),
        unidad_medida=unidad_medida,
        local_origen=local_origen,
    )
    return LineaGuiaTransferencia.objects.create(
        guia=guia,
        lote=lote,
        variante=variante,
        cantidad=cantidad,
        unidad_medida=unidad_medida,
        estado=EstadoLineaGuia.PENDIENTE,
    )


@transaction.atomic
def crear_guia(*, local_origen, local_destino, lineas, usuario=None):
    """Crea una guía en estado BORRADOR con código de seguimiento único.

    Recibe:
        local_origen: local que despacha (distinto del destino).
        local_destino: local que recibirá.
        lineas: lista de dicts con ``lote`` o ``variante`` (XOR),
            ``cantidad`` y ``unidad_medida`` (instancias, ya resueltas
            por el serializador).
        usuario: reservado para la bitácora (Hito 2).

    Retorna:
        La ``GuiaTransferencia`` creada.

    Lanza:
        ValueError si los locales coinciden o alguna línea es inválida.
        PermissionDenied si el usuario no opera ninguno de los dos
            locales (RF-16).
    """
    if local_origen.pk == local_destino.pk:
        raise ValueError(
            "El local de origen y el de destino deben ser distintos."
        )
    if not (
        acceso_local_permitido(usuario, local_origen)
        or acceso_local_permitido(usuario, local_destino)
    ):
        raise PermissionDenied(
            "Sin permiso para crear una transferencia entre "
            f"{local_origen.codigo} y {local_destino.codigo}."
        )
    if not lineas:
        raise ValueError("La guía debe incluir al menos una línea.")
    correlativo = ContadorCorrelativo.obtener_siguiente(
        TipoComprobante.PLANILLA_TRANSFERENCIA,
        local_origen,
        prefijo="TRA",
    )
    # El correlativo es por local (RF-54) pero codigo_guia tiene
    # unicidad global: se inserta el código del origen para que dos
    # locales no emitan el mismo número (p. ej. TRA-L01-2026-000001).
    _, resto = correlativo.split("-", 1)
    codigo_guia = f"TRA-{local_origen.codigo}-{resto}"
    guia = GuiaTransferencia.objects.create(
        codigo_guia=codigo_guia,
        local_origen=local_origen,
        local_destino=local_destino,
        estado=EstadoGuiaTransferencia.BORRADOR,
    )
    for datos in lineas:
        _crear_linea(guia, datos, local_origen)
    return guia


@transaction.atomic
def editar_guia(guia, *, lineas, usuario=None):
    """Reemplaza las líneas de una guía que sigue en BORRADOR (RF-21).

    Recibe:
        guia: guía a editar.
        lineas: lista de dicts con ``id`` de línea existente (opcional),
            ``lote`` o ``variante`` (XOR), ``cantidad`` y
            ``unidad_medida``.
        usuario: reservado para la bitácora (Hito 2).

    Retorna:
        La ``GuiaTransferencia`` editada.

    Lanza:
        ValueError si la guía no está en BORRADOR o una línea es inválida.
        PermissionDenied si el usuario no opera la guía (RF-16).

    Nota:
        ``local_origen``, ``local_destino`` y ``codigo_guia`` son
        inmutables porque el correlativo ya se emitió contra el origen.
        Las líneas que no llegan en el payload quedan en ``activo = false``.
    """
    if guia.estado != EstadoGuiaTransferencia.BORRADOR:
        raise ValueError(
            "Solo se puede editar una guía en estado BORRADOR."
        )
    _exigir_alcance_sobre_guia(usuario, guia, "editar")
    if not lineas:
        raise ValueError("La guía debe incluir al menos una línea.")
    existentes = {
        linea.id: linea for linea in guia.lineas.filter(activo=True)
    }
    conservadas = set()
    for datos in lineas:
        linea_id = datos.get("id")
        if linea_id and linea_id in existentes:
            linea = existentes[linea_id]
            linea.lote = datos.get("lote")
            linea.variante = datos.get("variante")
            linea.unidad_medida = datos.get("unidad_medida")
            linea.cantidad = _validar_linea(
                lote=linea.lote,
                variante=linea.variante,
                cantidad=datos.get("cantidad"),
                unidad_medida=linea.unidad_medida,
                local_origen=guia.local_origen,
            )
            linea.save()
            conservadas.add(linea.id)
        else:
            _crear_linea(guia, datos, guia.local_origen)
    for linea_id, linea in existentes.items():
        if linea_id not in conservadas:
            linea.activo = False
            linea.save(update_fields=["activo", "actualizado_en"])
    return guia


def _validar_saldos(guia, lineas):
    """Comprueba que el origen cubra todas las líneas antes de despachar.

    Agrega la demanda por ítem (material o variante) y por lote para
    detectar líneas duplicadas que, individualmente, caben en el saldo
    pero en conjunto lo exceden.
    """
    demanda_items = {}
    etiquetas = {}
    demanda_lotes = {}
    for linea in lineas:
        if linea.lote_id:
            material = linea.lote.material
            clave = ("material", material.id)
            etiquetas[clave] = material.codigo
            if material.es_continuo:
                demanda_lotes[linea.lote_id] = (
                    demanda_lotes.get(linea.lote_id, Decimal("0"))
                    + linea.cantidad
                )
        else:
            clave = ("variante", linea.variante_id)
            etiquetas[clave] = linea.variante.sku
        demanda_items[clave] = (
            demanda_items.get(clave, Decimal("0")) + linea.cantidad
        )

    for lote_id, requerido in demanda_lotes.items():
        lote = next(
            linea.lote for linea in lineas if linea.lote_id == lote_id
        )
        disponible = lote.longitud_actual or Decimal("0")
        if disponible < requerido:
            raise ValueError(
                f"Saldo insuficiente del lote {lote.numero_lote}: "
                f"disponible={disponible}, requerido={requerido}."
            )

    for clave, requerido in demanda_items.items():
        tipo, item_id = clave
        filtro = (
            {"material_id": item_id} if tipo == "material"
            else {"variante_id": item_id}
        )
        stock = Stock.objects.filter(
            local=guia.local_origen, activo=True, **filtro
        ).first()
        disponible = (
            stock.cantidad_disponible if stock is not None else Decimal("0")
        )
        if disponible < requerido:
            raise ValueError(
                f"Saldo insuficiente en {guia.local_origen.codigo} de "
                f"{etiquetas[clave]}: disponible={disponible}, "
                f"requerido={requerido}."
            )


def _marcar_lotes_vencidos(lineas):
    """Marca los lotes vencidos fuera de la transacción de despacho.

    El marcado debe persistir aunque el despacho aborte, por eso se
    ejecuta antes de abrir el ``atomic`` principal.
    """
    hoy = timezone.localdate()
    vencidos = []
    for linea in lineas:
        lote = linea.lote
        if (
            lote is not None
            and lote.fecha_vencimiento
            and lote.fecha_vencimiento < hoy
        ):
            lote.estado = EstadoLote.VENCIDO
            lote.save(update_fields=["estado", "actualizado_en"])
            vencidos.append(lote.numero_lote)
    if vencidos:
        raise ValueError(
            "Los siguientes lotes están vencidos y quedaron marcados "
            f"como descartables: {', '.join(vencidos)}."
        )


def despachar(guia, *, usuario=None):
    """Despacha la guía: pasa a EN_TRANSITO y genera las salidas en el
    local origen (RF-21, Flujo 4 pasos 2-3).

    Recibe:
        guia: guía en estado BORRADOR.
        usuario: responsable de la operación (RF-16 y bitácora Hito 2).

    Retorna:
        La ``GuiaTransferencia`` actualizada a EN_TRANSITO.

    Lanza:
        ValueError si la guía no está en BORRADOR, no tiene líneas, el
            saldo del origen es insuficiente o algún lote está vencido.
        PermissionDenied si el usuario no opera el local de origen.

    Nota:
        Los lotes vencidos se marcan antes de abrir la transacción para
        que el estado ``VENCIDO`` persista aunque el despacho aborte.
    """
    if guia.estado != EstadoGuiaTransferencia.BORRADOR:
        raise ValueError(
            f"Una guía en estado {guia.get_estado_display()} "
            "no puede despacharse."
        )
    _exigir_alcance(usuario, guia.local_origen, "despachar")
    lineas = _lineas_visibles(guia)
    if not lineas:
        raise ValueError("La guía no tiene líneas para despachar.")
    _marcar_lotes_vencidos(lineas)
    guia_original = guia

    with transaction.atomic():
        guia = GuiaTransferencia.objects.select_for_update().get(pk=guia.pk)
        if guia.estado != EstadoGuiaTransferencia.BORRADOR:
            raise ValueError(
                f"Una guía en estado {guia.get_estado_display()} "
                "no puede despacharse."
            )
        lineas = _lineas_visibles(guia)
        _validar_saldos(guia, lineas)
        for linea in lineas:
            if linea.lote_id:
                # Opción A: consumir_lote() es quien mueve el lote y el
                # saldo; no se llama además salida_de_stock() para no
                # descontar dos veces.
                servicio_lote.consumir_lote(
                    linea.lote,
                    cantidad=linea.cantidad,
                    usuario=usuario,
                    referencia=guia.codigo_guia,
                )
            else:
                salida_de_stock(
                    guia.local_origen,
                    linea.cantidad,
                    variante=linea.variante,
                    referencia=guia.codigo_guia,
                    usuario=usuario,
                )
            linea.estado = EstadoLineaGuia.DESPACHADA
            linea.save(update_fields=["estado", "actualizado_en"])
        guia.estado = EstadoGuiaTransferencia.EN_TRANSITO
        guia.save(update_fields=["estado", "actualizado_en"])
    guia_original.estado = guia.estado
    return guia


@transaction.atomic
def recibir(guia, *, cantidades=None, usuario=None):
    """Recibe la guía en el local destino: genera las entradas y, para
    materiales, crea el lote nuevo en destino (RF-21, Flujo 4 paso 4).

    Recibe:
        guia: guía en estado EN_TRANSITO.
        cantidades: dict opcional ``{linea_id: cantidad_recibida}`` para
            recepción parcial; por defecto se recibe lo despachado.
        usuario: responsable de la operación (RF-16 y bitácora Hito 2).

    Retorna:
        La ``GuiaTransferencia`` actualizada a RECIBIDA.

    Lanza:
        ValueError si la guía no está EN_TRANSITO o alguna cantidad es
            negativa o supera lo despachado.
        PermissionDenied si el usuario no opera el local de destino.

    Nota:
        Una línea recibida de menos queda en DESVIADA y la diferencia
        vuelve al origen por la misma fachada inversa
        (``entrada_a_stock`` / ``entrada_lote``).
    """
    guia_original = guia
    guia = GuiaTransferencia.objects.select_for_update().get(pk=guia.pk)
    if guia.estado != EstadoGuiaTransferencia.EN_TRANSITO:
        raise ValueError(
            f"Una guía en estado {guia.get_estado_display()} "
            "no puede recibirse."
        )
    _exigir_alcance(usuario, guia.local_destino, "recibir")
    cantidades = cantidades or {}
    lineas = _lineas_visibles(guia)
    if not lineas:
        raise ValueError("La guía no tiene líneas para recibir.")
    for indice, linea in enumerate(lineas, start=1):
        _recibir_linea(guia, linea, indice, cantidades.get(linea.id), usuario)
    guia.estado = EstadoGuiaTransferencia.RECIBIDA
    guia.save(update_fields=["estado", "actualizado_en"])
    guia_original.estado = guia.estado
    return guia


def _numero_lote_destino(guia, indice):
    """Compone el número de lote único que nace en el destino."""
    return f"{guia.codigo_guia}-{indice}"


def _recibir_linea(guia, linea, indice, cantidad_pedida, usuario):
    """Procesa la recepción de una línea y devuelve su nuevo estado."""
    enviada = linea.cantidad
    recibida = (
        enviada if cantidad_pedida is None else Decimal(str(cantidad_pedida))
    )
    if recibida < 0:
        raise ValueError("La cantidad recibida no puede ser negativa.")
    if recibida > enviada:
        raise ValueError(
            f"La línea {linea.id} no puede recibir más de {enviada}."
        )
    if linea.lote_id:
        if recibida > 0:
            origen = linea.lote
            servicio_lote.crear_lote(
                material=origen.material,
                local=guia.local_destino,
                numero_lote=_numero_lote_destino(guia, indice),
                cantidad=recibida,
                costo_unitario=origen.costo_unitario,
                moneda=origen.moneda,
                fecha_vencimiento=origen.fecha_vencimiento,
                origen="TRANSFERENCIA",
                usuario=usuario,
            )
        if recibida < enviada:
            servicio_lote.entrada_lote(
                linea.lote,
                cantidad=enviada - recibida,
                referencia=guia.codigo_guia,
                origen="TRANSFERENCIA",
                afectar_longitud_inicial=False,
                usuario=usuario,
            )
    else:
        if recibida > 0:
            entrada_a_stock(
                guia.local_destino,
                recibida,
                variante=linea.variante,
                referencia=guia.codigo_guia,
                usuario=usuario,
            )
        if recibida < enviada:
            entrada_a_stock(
                guia.local_origen,
                enviada - recibida,
                variante=linea.variante,
                referencia=guia.codigo_guia,
                usuario=usuario,
            )
    nuevo_estado = (
        EstadoLineaGuia.RECIBIDA
        if recibida == enviada
        else EstadoLineaGuia.DESVIADA
    )
    linea.cantidad_recibida = recibida
    linea.estado = nuevo_estado
    linea.save(
        update_fields=["estado", "cantidad_recibida", "actualizado_en"]
    )
    return nuevo_estado


@transaction.atomic
def rechazar(guia, *, motivo, usuario=None):
    """Rechaza la guía: revierte las salidas y retorna el stock al origen.

    Recibe:
        guia: guía en BORRADOR (antes de despachar) o EN_TRANSITO.
        motivo: justificación obligatoria del rechazo; queda reservado
            para la bitácora (Hito 2).
        usuario: responsable de la operación (RF-16 y bitácora Hito 2).

    Retorna:
        La ``GuiaTransferencia`` actualizada a RECHAZADA.

    Lanza:
        ValueError si la guía ya fue recibida o el motivo está vacío.
        PermissionDenied si el usuario no opera origen ni destino.
    """
    if guia.estado not in (
        EstadoGuiaTransferencia.BORRADOR,
        EstadoGuiaTransferencia.EN_TRANSITO,
    ):
        raise ValueError(
            f"Una guía en estado {guia.get_estado_display()} "
            "no puede rechazarse."
        )
    motivo = (motivo or "").strip()
    if not motivo:
        raise ValueError("El motivo del rechazo es obligatorio.")
    guia_original = guia
    guia = GuiaTransferencia.objects.select_for_update().get(pk=guia.pk)
    if guia.estado not in (
        EstadoGuiaTransferencia.BORRADOR,
        EstadoGuiaTransferencia.EN_TRANSITO,
    ):
        raise ValueError(
            f"Una guía en estado {guia.get_estado_display()} "
            "no puede rechazarse."
        )
    _exigir_alcance_sobre_guia(usuario, guia, "rechazar")
    if guia.estado == EstadoGuiaTransferencia.EN_TRANSITO:
        for linea in _lineas_visibles(guia):
            if linea.estado != EstadoLineaGuia.DESPACHADA:
                continue
            if linea.lote_id:
                servicio_lote.entrada_lote(
                    linea.lote,
                    cantidad=linea.cantidad,
                    referencia=guia.codigo_guia,
                    origen="TRANSFERENCIA",
                    afectar_longitud_inicial=False,
                    usuario=usuario,
                )
            else:
                entrada_a_stock(
                    guia.local_origen,
                    linea.cantidad,
                    variante=linea.variante,
                    referencia=guia.codigo_guia,
                    usuario=usuario,
                )
            linea.estado = EstadoLineaGuia.DESVIADA
            linea.save(update_fields=["estado", "actualizado_en"])
    guia.estado = EstadoGuiaTransferencia.RECHAZADA
    guia.motivo_rechazo = motivo
    guia.save(
        update_fields=["estado", "motivo_rechazo", "actualizado_en"]
    )
    guia_original.estado = guia.estado
    guia_original.motivo_rechazo = guia.motivo_rechazo
    return guia
