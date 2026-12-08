"""Servicios de cobros multi-moneda y saldo de pedidos (RF-42).

Dominio de Luis: registro y anulación de cobros en USD o VES con
``core.TasaCambio`` y cálculo del saldo pendiente por pedido.
"""


def listar_cobros(
    usuario,
    *,
    pedido_venta=None,
    local=None,
    moneda=None,
    metodo=None,
    fecha_desde=None,
    fecha_hasta=None,
):
    """Lista cobros activos visibles según alcance multi-local del usuario.

    Recibe:
        usuario: Usuario autenticado.
        pedido_venta: Instancia o ID de ``PedidoVenta`` opcional.
        local: ``Local`` opcional.
        moneda: ``"USD"`` o ``"VES"``.
        metodo: Valor de ``MetodoCobro``.
        fecha_desde: Fecha inicial.
        fecha_hasta: Fecha final.

    Retorna:
        QuerySet de ``Cobro``.
    """
    raise NotImplementedError("Hito 1 (Luis): implementar listar_cobros.")


def registrar_cobro(
    pedido, *, monto, moneda, metodo, referencia="", tasa_aplicada=None, usuario=None
):
    """Registra un cobro (parcial o total) en USD o VES sobre un pedido.

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        monto: Monto positivo en la moneda indicada.
        moneda: ``"USD"`` o ``"VES"``.
        metodo: Valor de ``MetodoCobro``.
        referencia: Referencia bancaria o nota del pago.
        tasa_aplicada: Instancia ``core.TasaCambio`` (obligatoria en ``VES``;
            si se omite en ``VES``, toma ``TasaCambio.obtener_vigente()``).
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``Cobro`` creada.
    """
    raise NotImplementedError("Hito 1 (Luis): implementar registrar_cobro.")


def anular_cobro(cobro, *, usuario=None):
    """Anula lógicamente un cobro (``activo=False`` y ``anulado_en``).

    Recibe:
        cobro: Instancia ``Cobro`` activo.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``Cobro`` anulada.
    """
    raise NotImplementedError("Hito 1 (Luis): implementar anular_cobro.")


def saldo_pedido(pedido):
    """Calcula el resumen financiero en USD de un pedido de venta.

    Recibe:
        pedido: Instancia ``PedidoVenta``.

    Retorna:
        Diccionario con ``total_usd``, ``pagado_usd`` y ``saldo_pendiente_usd``.
    """
    raise NotImplementedError("Hito 1 (Luis): implementar saldo_pedido.")
