"""Servicios de órdenes de producción y cierre con costeo (RF-30, RF-35).

Dominio de Gaby: creación de órdenes (desde pedido o directas), transición
de ciclo de vida y cierre con cálculo de costo real e ingreso a stock.
"""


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
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar listar_ordenes.")


def obtener_orden(usuario, orden_id):
    """Obtiene una orden con sus pasos precargados validando scope local.

    Recibe:
        usuario: Usuario autenticado.
        orden_id: Identificador de la ``OrdenProduccion``.

    Retorna:
        Instancia ``OrdenProduccion``.
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar obtener_orden.")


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
    """Crea una ``OrdenProduccion`` (directa o vinculada a pedido) y su ruta inicial.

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
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar crear_orden.")


def iniciar_orden(orden, *, usuario=None):
    """Pasa una orden de ``CREADA`` a ``EN_PRODUCCION``.

    Recibe:
        orden: Instancia ``OrdenProduccion``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``OrdenProduccion`` actualizada.
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar iniciar_orden.")


def cerrar_orden(orden, *, usuario=None, moneda="USD"):
    """Cierra la orden, calcula costos, ingresa producto a stock y notifica a ``sales``.

    Recibe:
        orden: Instancia ``OrdenProduccion`` con todos sus pasos terminados.
        usuario: Usuario autenticado.
        moneda: ``"USD"`` o ``"VES"``.

    Retorna:
        Instancia ``OrdenProduccion`` en estado ``TERMINADA`` con
        ``costo_materiales``, ``costo_horas``, ``costo_total`` y ``fecha_cierre``.
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar cerrar_orden.")


def anular_orden(orden, *, motivo="", usuario=None):
    """Anula una orden de producción no terminada.

    Recibe:
        orden: Instancia ``OrdenProduccion``.
        motivo: Motivo descriptivo opcional para trazabilidad.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``OrdenProduccion`` en estado ``ANULADA``.
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar anular_orden.")
