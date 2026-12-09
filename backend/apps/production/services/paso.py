"""Servicios de pasos de ruta multi-local (RF-31).

Dominio de Gaby: encadenamiento de pasos por local, asignación de trabajador
y transiciones ``PENDIENTE -> EN_PROCESO -> TERMINADO``.
"""


def listar_pasos(usuario, *, orden_produccion=None, local=None, estado=None):
    """Lista pasos de producción filtrados por alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        orden_produccion: Instancia o ID de ``OrdenProduccion``.
        local: ``Local`` opcional.
        estado: Valor de ``EstadoPasoProduccion``.

    Retorna:
        QuerySet de ``PasoProduccion``.
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar listar_pasos.")


def agregar_paso(
    orden,
    *,
    orden_paso,
    tipo,
    local,
    trabajador=None,
    descripcion_tarea="",
    usuario=None,
):
    """Agrega un ``PasoProduccion`` a la ruta de una orden abierta.

    Recibe:
        orden: Instancia ``OrdenProduccion``.
        orden_paso: Entero positivo único dentro de la orden.
        tipo: Valor de ``TipoPaso``.
        local: ``Local`` donde se ejecuta el paso.
        trabajador: Instancia ``hr.Trabajador`` opcional.
        descripcion_tarea: Detalle de la tarea.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PasoProduccion`` creada.
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar agregar_paso.")


def asignar_trabajador(paso, *, trabajador, usuario=None):
    """Asigna un trabajador al paso validando alcance sobre el local del paso.

    Recibe:
        paso: Instancia ``PasoProduccion``.
        trabajador: Instancia ``hr.Trabajador``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PasoProduccion`` actualizada.
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar asignar_trabajador.")


def iniciar_paso(paso, *, usuario=None):
    """Inicia un paso validando secuencia previa y local del usuario.

    Recibe:
        paso: Instancia ``PasoProduccion``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PasoProduccion`` en estado ``EN_PROCESO``.
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar iniciar_paso.")


def terminar_paso(paso, *, usuario=None):
    """Finaliza un paso ``EN_PROCESO`` registrando ``terminado_en``.

    Recibe:
        paso: Instancia ``PasoProduccion``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PasoProduccion`` en estado ``TERMINADO``.
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar terminar_paso.")
