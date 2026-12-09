"""Fachada de servicios del módulo ventas.

Única puerta de entrada para el resto del sistema: los dominios y las
demás apps se comunican importando de este paquete, nunca de submódulos
internos (docs/04, "Capa de servicios").
"""

from .cliente import (
    actualizar_cliente,
    crear_cliente,
    desactivar_cliente,
    historial_pedidos_cliente,
    listar_clientes,
    obtener_cliente,
)
from .cobro import (
    anular_cobro,
    listar_cobros,
    registrar_cobro,
    saldo_pedido,
)
from .factura import (
    anular_factura,
    datos_nota_entrega,
    emitir_factura,
    listar_facturas,
    obtener_factura,
)
from .pedido import (
    actualizar_pedido,
    anular_pedido,
    confirmar_pedido,
    crear_pedido,
    enviar_a_produccion,
    listar_pedidos,
    marcar_entregado,
    marcar_pedido_listo,
    marcar_pedido_listo_desde_produccion,
    obtener_pedido,
)

__all__ = [
    # cliente.py (Luis)
    "actualizar_cliente",
    "crear_cliente",
    "desactivar_cliente",
    "historial_pedidos_cliente",
    "listar_clientes",
    "obtener_cliente",
    # cobro.py (Luis)
    "anular_cobro",
    "listar_cobros",
    "registrar_cobro",
    "saldo_pedido",
    # factura.py (Enrrill)
    "anular_factura",
    "datos_nota_entrega",
    "emitir_factura",
    "listar_facturas",
    "obtener_factura",
    # pedido.py (Enrrill)
    "actualizar_pedido",
    "anular_pedido",
    "confirmar_pedido",
    "crear_pedido",
    "enviar_a_produccion",
    "listar_pedidos",
    "marcar_entregado",
    "marcar_pedido_listo",
    "marcar_pedido_listo_desde_produccion",
    "obtener_pedido",
]
