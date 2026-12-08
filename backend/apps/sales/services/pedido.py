"""Servicios de pedidos de venta y máquina de estados (RF-37, RF-38, RF-39, RF-43).

Dominio de Enrrill: creación/edición de pedidos con líneas, cotización desde
``pricing`` con bloqueo de precio, máquina de estados y anulación con reversa.
"""


def listar_pedidos(
    usuario, *, local=None, vista=None, estado=None, cliente=None, search=None
):
    """Lista pedidos visibles para el usuario según alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        local: ``Local`` opcional para filtrar (validado con scope).
        vista: ``"abiertos"`` (cotizado..listo) o ``"ventas"`` (entregado/facturado).
        estado: Estado puntual de ``EstadoPedido``.
        cliente: Instancia o ID de ``Cliente`` opcional.
        search: Término de búsqueda por código o nombre/RIF del cliente.

    Retorna:
        QuerySet de ``PedidoVenta`` ordenado por ``-creado_en``.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar listar_pedidos.")


def obtener_pedido(usuario, pedido_id):
    """Obtiene el detalle de un pedido validando alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        pedido_id: Identificador primario del ``PedidoVenta``.

    Retorna:
        Instancia ``PedidoVenta`` con líneas, cobros y facturas precargadas.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar obtener_pedido.")


def crear_pedido(
    usuario,
    *,
    cliente,
    local,
    lineas,
    moneda="USD",
    vendedor=None,
    fecha_compromiso=None,
):
    """Crea un ``PedidoVenta`` en estado ``COTIZADO`` con sus ``LineaPedido``.

    Recibe:
        usuario: Usuario autenticado.
        cliente: Instancia ``Cliente``.
        local: Instancia ``Local`` donde se registra la venta.
        lineas: Lista de diccionarios con datos de cada ``LineaPedido``.
        moneda: ``"USD"`` o ``"VES"``.
        vendedor: Instancia ``hr.Trabajador`` opcional.
        fecha_compromiso: Fecha estimada opcional.

    Retorna:
        Instancia ``PedidoVenta`` creada con ``total`` calculado.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar crear_pedido.")


def actualizar_pedido(pedido, *, datos, usuario=None):
    """Actualiza cabecera o líneas de un pedido antes de facturar.

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        datos: Diccionario de campos/líneas a actualizar.
        usuario: Usuario autenticado que ejecuta el cambio.

    Retorna:
        Instancia ``PedidoVenta`` actualizada.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar actualizar_pedido.")


def confirmar_pedido(pedido, *, usuario=None):
    """Pasa un pedido de ``COTIZADO`` a ``CONFIRMADO`` y bloquea precios.

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PedidoVenta`` confirmada con ``confirmado_en``.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar confirmar_pedido.")


def enviar_a_produccion(pedido, *, usuario=None):
    """Pasa un pedido de ``CONFIRMADO`` a ``EN_PRODUCCION``.

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PedidoVenta`` actualizada.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar enviar_a_produccion.")


def marcar_pedido_listo(pedido, *, usuario=None):
    """Marca un pedido ``CONFIRMADO`` o ``EN_PRODUCCION`` como ``LISTO``.

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PedidoVenta`` en estado ``LISTO``.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar marcar_pedido_listo.")


def marcar_pedido_listo_desde_produccion(pedido_id, *, usuario=None):
    """Fachada invocada por ``production`` al cerrar una orden asociada a pedido.

    Recibe:
        pedido_id: ID del ``PedidoVenta`` referenciado por ``OrdenProduccion``.
        usuario: Usuario que cierra la orden (opcional).

    Retorna:
        Instancia ``PedidoVenta`` actualizada o ``None`` si no aplica.
    """
    raise NotImplementedError(
        "Hito 1 (Enrrill): implementar marcar_pedido_listo_desde_produccion."
    )


def marcar_entregado(pedido, *, usuario=None):
    """Pasa un pedido de ``LISTO`` a ``ENTREGADO``.

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PedidoVenta`` en estado ``ENTREGADO``.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar marcar_entregado.")


def anular_pedido(pedido, *, motivo, usuario=None):
    """Anula un pedido exigiendo motivo y revirtiendo reservas/stock si aplica (RF-43).

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        motivo: Justificación obligatoria no vacía.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PedidoVenta`` en estado ``ANULADO``.
    """
    raise NotImplementedError("Hito 1 (Enrrill): implementar anular_pedido.")
