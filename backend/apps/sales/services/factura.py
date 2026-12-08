"""Servicios de facturación propia y notas de entrega (RF-40, RF-41, RF-43).

Dominio de Enrrill: emisión correlativa atómica, descuento de stock en
``inventory``, anulación con reversa de stock y datos para ``documents``.
"""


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
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar listar_facturas.")


def obtener_factura(usuario, factura_id):
    """Obtiene una factura por ID validando el alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        factura_id: ID de la ``Factura``.

    Retorna:
        Instancia ``Factura``.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar obtener_factura.")


def emitir_factura(pedido, *, usuario, tipo="PROPIA"):
    """Emite factura con correlativo atómico y descuenta stock del local (RF-40).

    Recibe:
        pedido: Instancia ``PedidoVenta`` en estado ``LISTO`` o ``ENTREGADO``.
        usuario: Usuario autenticado que emite.
        tipo: ``"PROPIA"`` o ``"FISCAL"``.

    Retorna:
        Instancia ``Factura`` emitida.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar emitir_factura.")


def anular_factura(factura, *, motivo, usuario):
    """Anula una factura y revierte los descuentos de stock en el local (RF-43).

    Recibe:
        factura: Instancia ``Factura`` en estado ``EMITIDA``.
        motivo: Justificación obligatoria no vacía.
        usuario: Usuario autenticado que anula.

    Retorna:
        Instancia ``Factura`` en estado ``ANULADA``.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar anular_factura.")


def datos_nota_entrega(pedido, *, usuario):
    """Prepara la estructura de nota de entrega física para ``documents`` (RF-41).

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        usuario: Usuario autenticado.

    Retorna:
        Diccionario serializable con cliente, local, código e ítems entregados.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar datos_nota_entrega.")
