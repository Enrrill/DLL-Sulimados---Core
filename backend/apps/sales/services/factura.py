"""Servicios de facturación propia y notas de entrega (RF-40, RF-41, RF-43).

Dominio de Enrrill: emisión correlativa atómica, descuento de stock en
``inventory``, anulación con reversa de stock y datos para ``documents``.
"""

from datetime import date

from django.db import transaction
from django.db.models import Prefetch, Q
from django.utils import timezone
from django.utils.dateparse import parse_date

from backend.apps.audit.choices import AccionAuditoria
from backend.apps.core.choices import TipoComprobante
from backend.apps.core.models import ContadorCorrelativo
from backend.apps.inventory.services import entrada_a_stock, salida_de_stock
from backend.apps.sales.choices import (
    EstadoFactura,
    EstadoPedido,
    TipoFactura,
    TipoLineaPedido,
)
from backend.apps.sales.models import Factura, LineaPedido, PedidoVenta
from backend.apps.sales.permissions import locales_operables
from backend.apps.sales.services.pedido import (
    _registrar_evento_auditoria,
    _validar_alcance,
)

_ESTADOS_FACTURABLES = (EstadoPedido.LISTO, EstadoPedido.ENTREGADO)
_ESTADOS_NOTA_ENTREGA = (
    EstadoPedido.LISTO,
    EstadoPedido.ENTREGADO,
    EstadoPedido.FACTURADO,
)
_TIPOS_LINEA_FISICA = (
    TipoLineaPedido.PRODUCTO,
    TipoLineaPedido.PRODUCTO_PERSONALIZADO,
)


# ============================================================
# Helpers de validación e integración desacoplada
# ============================================================


def _parsear_fecha(valor, campo):
    """Convierte una fecha ISO o ``date`` validando formato."""
    if valor is None or valor == "":
        return None
    if isinstance(valor, date):
        return valor
    if isinstance(valor, str):
        fecha = parse_date(valor.strip())
        if fecha is not None:
            return fecha
    raise ValueError(f"{campo} debe tener formato YYYY-MM-DD.")


def _lineas_fisicas(pedido):
    """Devuelve las líneas activas con producto físico (variante)."""
    return list(
        pedido.lineas.filter(
            activo=True,
            tipo_linea__in=_TIPOS_LINEA_FISICA,
            variante__isnull=False,
        ).select_related(
            "variante",
            "variante__producto",
            "variante__talla",
            "material",
            "unidad_medida",
            "unidad_medida_medida",
        )
    )


def _consultar_saldo_pedido(pedido):
    """Consulta el saldo vía ``sales.services.cobro`` sin bloquear stubs."""
    try:
        from backend.apps.sales.services.cobro import saldo_pedido
    except ImportError:
        return None
    try:
        return saldo_pedido(pedido)
    except NotImplementedError:
        return None


def _registrar_documento_factura(factura, *, usuario):
    """Hook desacoplado hacia ``documents`` al emitir una factura."""
    try:
        from backend.apps.documents.services import generar_documento_factura
    except ImportError:
        return None
    try:
        return generar_documento_factura(factura, usuario=usuario)
    except NotImplementedError:
        return None


def _anular_documento_factura(factura, *, motivo, usuario):
    """Hook desacoplado hacia ``documents`` al anular una factura."""
    try:
        from backend.apps.documents.services import anular_documento_factura
    except ImportError:
        return None
    try:
        return anular_documento_factura(factura, motivo=motivo, usuario=usuario)
    except NotImplementedError:
        return None


# ============================================================
# API pública de facturación y nota de entrega
# ============================================================


def _filtrar_fechas(qs, fecha_desde, fecha_hasta):
    """Aplica filtros de rango de ``fecha_emision`` validando formato y orden."""
    desde = _parsear_fecha(fecha_desde, "fecha_desde")
    hasta = _parsear_fecha(fecha_hasta, "fecha_hasta")
    if desde is not None and hasta is not None and desde > hasta:
        raise ValueError("fecha_desde no puede ser mayor que fecha_hasta.")
    if desde is not None:
        qs = qs.filter(fecha_emision__gte=desde)
    if hasta is not None:
        qs = qs.filter(fecha_emision__lte=hasta)
    return qs


def listar_facturas(
    usuario,
    *,
    local=None,
    estado=None,
    tipo=None,
    fecha_desde=None,
    fecha_hasta=None,
    search=None,
):
    """Lista facturas visibles para el usuario según alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        local: ``Local`` opcional.
        estado: ``EstadoFactura`` opcional.
        tipo: ``TipoFactura`` opcional.
        fecha_desde: Fecha inicial de emisión.
        fecha_hasta: Fecha final de emisión.
        search: Búsqueda por número de factura, código de pedido o cliente.

    Retorna:
        QuerySet de ``Factura``.

    Lanza:
        PermissionDenied si el local no es operable por el usuario.
        ValueError si los filtros de estado, tipo o fechas son inválidos.
    """
    qs = Factura.objects.filter(
        local__in=locales_operables(usuario), activo=True
    ).select_related("pedido_venta", "pedido_venta__cliente", "local", "emitida_por")

    if local is not None:
        _validar_alcance(usuario, local, accion="consultar facturas")
        qs = qs.filter(local=local)

    if estado is not None:
        if estado not in EstadoFactura.values:
            raise ValueError(
                f"Estado de factura no admitido: {estado}. "
                f"Use uno de {tuple(EstadoFactura.values)}."
            )
        qs = qs.filter(estado=estado)

    if tipo is not None:
        if tipo not in TipoFactura.values:
            raise ValueError(
                f"Tipo de factura no admitido: {tipo}. "
                f"Use uno de {tuple(TipoFactura.values)}."
            )
        qs = qs.filter(tipo=tipo)

    qs = _filtrar_fechas(qs, fecha_desde, fecha_hasta)

    if search and search.strip():
        termino = search.strip()
        qs = qs.filter(
            Q(numero__icontains=termino)
            | Q(pedido_venta__codigo__icontains=termino)
            | Q(pedido_venta__cliente__nombre__icontains=termino)
            | Q(pedido_venta__cliente__rif__icontains=termino)
        )

    return qs


def obtener_factura(usuario, factura_id):
    """Obtiene una factura por ID validando el alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        factura_id: ID de la ``Factura``.

    Retorna:
        Instancia ``Factura``.

    Lanza:
        ``Factura.DoesNotExist`` si no existe o está inactiva.
        PermissionDenied si pertenece a un local fuera de alcance.
    """
    factura = (
        Factura.objects.select_related(
            "pedido_venta",
            "pedido_venta__cliente",
            "local",
            "emitida_por",
        )
        .prefetch_related(
            Prefetch(
                "pedido_venta__lineas",
                queryset=LineaPedido.objects.filter(activo=True),
            )
        )
        .get(pk=factura_id, activo=True)
    )
    _validar_alcance(usuario, factura.local, accion="consultar facturas")
    return factura


@transaction.atomic
def emitir_factura(pedido, *, usuario, tipo="PROPIA"):
    """Emite factura con correlativo atómico y descuenta stock del local (RF-40).

    Recibe:
        pedido: Instancia ``PedidoVenta`` en estado ``LISTO`` o ``ENTREGADO``.
        usuario: Usuario autenticado que emite.
        tipo: ``"PROPIA"`` o ``"FISCAL"``.

    Retorna:
        Instancia ``Factura`` emitida.

    Lanza:
        PermissionDenied si el usuario no opera el local del pedido.
        ValueError si el tipo, el estado, el pedido o el stock no son válidos.
    """
    if usuario is None:
        raise ValueError("Se requiere el usuario que emite la factura.")
    if tipo not in TipoFactura.values:
        raise ValueError(
            f"Tipo de factura no admitido: {tipo}. "
            f"Use uno de {tuple(TipoFactura.values)}."
        )

    pedido = (
        PedidoVenta.objects.select_for_update()
        .select_related("local", "cliente")
        .get(pk=pedido.pk)
    )
    _validar_alcance(usuario, pedido.local, accion="emitir facturas")

    if not pedido.activo:
        raise ValueError("No se puede facturar un pedido inactivo.")
    if pedido.estado not in _ESTADOS_FACTURABLES:
        raise ValueError(
            "Solo se pueden facturar pedidos en estado LISTO o ENTREGADO; "
            f"estado actual: {pedido.get_estado_display()}."
        )
    if pedido.facturas.filter(estado=EstadoFactura.EMITIDA, activo=True).exists():
        raise ValueError("El pedido ya tiene una factura emitida activa.")
    if not pedido.lineas.filter(activo=True).exists():
        raise ValueError("El pedido debe tener al menos una línea activa.")

    saldo = _consultar_saldo_pedido(pedido)
    fecha_emision = timezone.localdate()
    numero = ContadorCorrelativo.obtener_siguiente(
        TipoComprobante.FACTURA,
        pedido.local,
        anio=fecha_emision.year,
        prefijo=f"FAC-{pedido.local.codigo}"[:8],
    )
    factura = Factura.objects.create(
        pedido_venta=pedido,
        local=pedido.local,
        numero=numero,
        anio=fecha_emision.year,
        tipo=tipo,
        estado=EstadoFactura.EMITIDA,
        total=pedido.total,
        moneda=pedido.moneda,
        fecha_emision=fecha_emision,
        emitida_por=usuario,
    )

    for linea in _lineas_fisicas(pedido):
        salida_de_stock(
            pedido.local,
            linea.cantidad,
            variante=linea.variante,
            referencia=factura.numero,
            usuario=usuario,
        )

    estado_antes = pedido.estado
    pedido.estado = EstadoPedido.FACTURADO
    pedido.save(update_fields=["estado", "actualizado_en"])

    _registrar_documento_factura(factura, usuario=usuario)
    datos_despues = {
        "numero": factura.numero,
        "tipo": factura.tipo,
        "estado": factura.estado,
        "total": str(factura.total),
        "pedido_id": pedido.pk,
    }
    if saldo is not None:
        datos_despues["saldo_pendiente_usd"] = str(saldo.get("saldo_pendiente_usd", ""))
    _registrar_evento_auditoria(
        usuario=usuario,
        local=pedido.local,
        accion=AccionAuditoria.INSERT,
        entidad="Factura",
        entidad_id=factura.pk,
        datos_despues=datos_despues,
    )
    _registrar_evento_auditoria(
        usuario=usuario,
        local=pedido.local,
        accion=AccionAuditoria.UPDATE,
        entidad="PedidoVenta",
        entidad_id=pedido.pk,
        datos_antes={"estado": estado_antes},
        datos_despues={
            "estado": pedido.estado,
            "factura_numero": factura.numero,
        },
    )
    return factura


@transaction.atomic
def anular_factura(factura, *, motivo, usuario):
    """Anula una factura y revierte los descuentos de stock en el local (RF-43).

    Al anular, el pedido asociado vuelve de ``FACTURADO`` a ``LISTO`` para
    mantener consistencia entre vistas y permitir re-facturar, entregar o
    anular el pedido.

    Recibe:
        factura: Instancia ``Factura`` en estado ``EMITIDA``.
        motivo: Justificación obligatoria no vacía.
        usuario: Usuario autenticado que anula.

    Retorna:
        Instancia ``Factura`` en estado ``ANULADA``.

    Lanza:
        PermissionDenied si el usuario no opera el local de la factura.
        ValueError si el motivo está vacío o la factura ya fue anulada.
    """
    factura = (
        Factura.objects.select_for_update()
        .select_related("local", "pedido_venta")
        .get(pk=factura.pk)
    )
    pedido = PedidoVenta.objects.select_for_update().get(pk=factura.pedido_venta_id)
    _validar_alcance(usuario, factura.local, accion="anular facturas")

    motivo = (motivo or "").strip()
    if not motivo:
        raise ValueError("Debe indicar el motivo de anulación.")
    if len(motivo) > 200:
        raise ValueError("El motivo de anulación no puede superar 200 caracteres.")
    if not factura.activo:
        raise ValueError("No se puede anular una factura inactiva.")
    if factura.estado == EstadoFactura.ANULADA:
        raise ValueError("La factura ya está anulada.")

    estado_factura_antes = factura.estado
    factura.estado = EstadoFactura.ANULADA
    factura.motivo_anulacion = motivo
    factura.save(update_fields=["estado", "motivo_anulacion", "actualizado_en"])

    for linea in _lineas_fisicas(pedido):
        entrada_a_stock(
            factura.local,
            linea.cantidad,
            variante=linea.variante,
            referencia=f"ANUL-{factura.numero}",
            usuario=usuario,
        )

    estado_pedido_antes = pedido.estado
    if pedido.estado == EstadoPedido.FACTURADO:
        pedido.estado = EstadoPedido.LISTO
        pedido.save(update_fields=["estado", "actualizado_en"])
        _registrar_evento_auditoria(
            usuario=usuario,
            local=factura.local,
            accion=AccionAuditoria.UPDATE,
            entidad="PedidoVenta",
            entidad_id=pedido.pk,
            datos_antes={"estado": estado_pedido_antes},
            datos_despues={"estado": pedido.estado},
        )

    _anular_documento_factura(factura, motivo=motivo, usuario=usuario)
    _registrar_evento_auditoria(
        usuario=usuario,
        local=factura.local,
        accion=AccionAuditoria.UPDATE,
        entidad="Factura",
        entidad_id=factura.pk,
        datos_antes={"estado": estado_factura_antes},
        datos_despues={
            "estado": factura.estado,
            "motivo_anulacion": factura.motivo_anulacion,
        },
    )
    return factura


def datos_nota_entrega(pedido, *, usuario):
    """Prepara la estructura de nota de entrega física para ``documents`` (RF-41).

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        usuario: Usuario autenticado.

    Retorna:
        Diccionario serializable con cliente, local, código e ítems entregados.

    Lanza:
        PermissionDenied si el usuario no opera el local del pedido.
        ValueError si el pedido está inactivo o aún no está listo para entrega.
    """
    pedido = PedidoVenta.objects.select_related("cliente", "local").get(pk=pedido.pk)
    _validar_alcance(usuario, pedido.local, accion="consultar nota de entrega")
    if not pedido.activo:
        raise ValueError("No se puede generar nota de entrega de un pedido inactivo.")
    if pedido.estado not in _ESTADOS_NOTA_ENTREGA:
        raise ValueError(
            "La nota de entrega requiere un pedido LISTO, ENTREGADO o "
            f"FACTURADO; estado actual: {pedido.get_estado_display()}."
        )

    factura = (
        pedido.facturas.filter(estado=EstadoFactura.EMITIDA, activo=True)
        .order_by("-creado_en")
        .first()
    )
    items = []
    for linea in _lineas_fisicas(pedido):
        medida = None
        if linea.medida_cantidad is not None:
            medida = f"{linea.medida_cantidad} " f"{linea.unidad_medida_medida.codigo}"
        items.append(
            {
                "linea_id": linea.pk,
                "tipo_linea": linea.tipo_linea,
                "variante_id": linea.variante_id,
                "sku": linea.variante.sku,
                "producto": linea.variante.producto.nombre,
                "talla": (
                    linea.variante.talla.codigo if linea.variante.talla_id else None
                ),
                "color": linea.variante.color,
                "material": (linea.material.nombre if linea.material_id else None),
                "medida": medida,
                "unidad_medida": (
                    linea.unidad_medida.codigo if linea.unidad_medida_id else None
                ),
                "cantidad": str(linea.cantidad),
                "nota": linea.nota,
            }
        )

    return {
        "tipo_documento": TipoComprobante.NOTA_ENTREGA,
        "pedido": {
            "id": pedido.pk,
            "codigo": pedido.codigo,
            "estado": pedido.estado,
            "fecha_compromiso": (
                pedido.fecha_compromiso.isoformat() if pedido.fecha_compromiso else None
            ),
        },
        "factura": (
            {
                "id": factura.pk,
                "numero": factura.numero,
                "tipo": factura.tipo,
                "fecha_emision": factura.fecha_emision.isoformat(),
            }
            if factura is not None
            else None
        ),
        "local": {
            "id": pedido.local_id,
            "codigo": pedido.local.codigo,
            "nombre": pedido.local.nombre,
        },
        "cliente": {
            "id": pedido.cliente_id,
            "nombre": pedido.cliente.nombre,
            "rif": pedido.cliente.rif,
            "telefono": pedido.cliente.telefono,
            "correo": pedido.cliente.correo,
        },
        "items": items,
    }
