"""Fachada de servicios del módulo producción.

Única puerta de entrada para el resto del sistema: los dominios y las
demás apps se comunican importando de este paquete, nunca de submódulos
internos (docs/04, "Capa de servicios").
"""

from .consumo import listar_consumos, registrar_consumo
from .maquina import (
    actualizar_maquina,
    cambiar_estado_maquina,
    crear_maquina,
    desactivar_maquina,
    listar_maquinas,
    obtener_maquina,
)
from .operacion import (
    listar_operaciones,
    registrar_operacion,
    total_horas_orden,
)
from .orden import (
    actualizar_orden,
    anular_orden,
    cerrar_orden,
    crear_orden,
    iniciar_orden,
    listar_ordenes,
    obtener_orden,
)
from .paso import (
    actualizar_paso,
    agregar_paso,
    asignar_trabajador,
    iniciar_paso,
    listar_pasos,
    terminar_paso,
)

__all__ = [
    # consumo.py (Gaby)
    "listar_consumos",
    "registrar_consumo",
    # maquina.py (Pablo)
    "actualizar_maquina",
    "cambiar_estado_maquina",
    "crear_maquina",
    "desactivar_maquina",
    "listar_maquinas",
    "obtener_maquina",
    # operacion.py (Pablo)
    "listar_operaciones",
    "registrar_operacion",
    "total_horas_orden",
    # orden.py (Gaby)
    "actualizar_orden",
    "anular_orden",
    "cerrar_orden",
    "crear_orden",
    "iniciar_orden",
    "listar_ordenes",
    "obtener_orden",
    # paso.py (Gaby)
    "actualizar_paso",
    "agregar_paso",
    "asignar_trabajador",
    "iniciar_paso",
    "listar_pasos",
    "terminar_paso",
]
