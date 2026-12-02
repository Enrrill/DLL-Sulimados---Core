"""Fachada de servicios del módulo inventario.

Única puerta de entrada para el resto del sistema: los dominios se
comunican entre sí importando de este paquete, nunca de módulos
internos (docs/04, "Capa de servicios").

Uso::

    from backend.apps.inventory.services import entrada_a_stock
"""

from .lote import (
    cambiar_estado_lote,
    consumir_lote,
    crear_lote,
    entrada_lote,
    listar_lotes,
    marcar_desperdicio,
)
from .movimientos import (
    entrada_a_stock,
    registrar_movimiento,
    salida_de_stock,
)
from .stock import consolidado_global, listar_stock, obtener_stock
from .transferencia import (
    crear_guia,
    despachar,
    editar_guia,
    listar_guias,
    recibir,
    rechazar,
)
from .valorizacion import (
    actualizar_costo_promedio,
    listar_niveles_minimos,
    valorizacion_actual,
    verificar_niveles_minimos,
)

__all__ = [
    # lote.py (Gaby)
    "cambiar_estado_lote",
    "consumir_lote",
    "crear_lote",
    "entrada_lote",
    "listar_lotes",
    "marcar_desperdicio",
    # movimientos.py (Enrrill — núcleo compartido)
    "entrada_a_stock",
    "registrar_movimiento",
    "salida_de_stock",
    # stock.py (Enrrill)
    "consolidado_global",
    "listar_stock",
    "obtener_stock",
    # transferencia.py (Luis)
    "crear_guia",
    "despachar",
    "editar_guia",
    "listar_guias",
    "recibir",
    "rechazar",
    # valorizacion.py (Pablo)
    "actualizar_costo_promedio",
    "listar_niveles_minimos",
    "valorizacion_actual",
    "verificar_niveles_minimos",
]
