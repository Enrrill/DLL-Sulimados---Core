"""Servicios de operaciones de máquina y cálculo de horas (RF-33).

Dominio de Pablo: registro de uso de máquina por paso, acumulación de
``horas_operativas`` y resumen de horas para cierre de orden.
"""


def listar_operaciones(
    usuario,
    *,
    paso=None,
    orden_produccion=None,
    maquina=None,
    operador=None,
    resultado=None,
):
    """Lista operaciones de máquina visibles según alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        paso: Instancia o ID de ``PasoProduccion``.
        orden_produccion: Instancia o ID de ``OrdenProduccion``.
        maquina: Instancia o ID de ``Maquina``.
        operador: Instancia o ID de ``hr.Trabajador``.
        resultado: Valor de ``ResultadoOperacion``.

    Retorna:
        QuerySet de ``OperacionMaquina``.
    """
    raise NotImplementedError("Hito 1 (Pablo): implementar listar_operaciones.")


def registrar_operacion(
    paso,
    *,
    maquina,
    operador_trabajador,
    duracion_minutos,
    resultado="COMPLETADO",
    nota="",
    usuario=None,
):
    """Registra una operación de máquina y suma horas operativas al equipo.

    Recibe:
        paso: Instancia ``PasoProduccion`` en estado ``EN_PROCESO``.
        maquina: Instancia ``Maquina`` operativa en el mismo local del paso.
        operador_trabajador: Instancia ``hr.Trabajador``.
        duracion_minutos: Duración no negativa en minutos.
        resultado: Valor de ``ResultadoOperacion``.
        nota: Observación opcional.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``OperacionMaquina`` creada.
    """
    raise NotImplementedError("Hito 1 (Pablo): implementar registrar_operacion.")


def total_horas_orden(orden):
    """Calcula el total de horas de máquina acumuladas en una orden de producción.

    Recibe:
        orden: Instancia ``OrdenProduccion``.

    Retorna:
        ``Decimal`` con el total de horas operadas en todos los pasos activos.
    """
    raise NotImplementedError("Hito 1 (Pablo): implementar total_horas_orden.")
