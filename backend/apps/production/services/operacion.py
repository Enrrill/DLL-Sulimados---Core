"""Servicios de operaciones de máquina y cálculo de horas (RF-33).

Dominio de Pablo: registro de uso de máquina por paso, acumulación de
``horas_operativas`` y resumen de horas para cierre de orden.
"""

from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.db.models import Sum

from backend.apps.hr.models import Trabajador
from backend.apps.production.choices import (
    EstadoMaquina,
    EstadoPasoProduccion,
    ResultadoOperacion,
)
from backend.apps.production.models import (
    Maquina,
    OperacionMaquina,
    OrdenProduccion,
    PasoProduccion,
)
from backend.apps.production.permissions import (
    acceso_local_permitido,
    locales_operables,
)

_CENTESIMAS = Decimal("0.01")
_MINUTOS_POR_HORA = Decimal("60")
_LARGO_NOTA = OperacionMaquina._meta.get_field("nota").max_length


# ============================================================
# Helpers
# ============================================================


def _a_horas(minutos):
    """Convierte minutos a horas cuantizadas a 2 decimales (ROUND_HALF_UP)."""
    return (Decimal(minutos) / _MINUTOS_POR_HORA).quantize(
        _CENTESIMAS, rounding=ROUND_HALF_UP
    )


def _a_decimal(valor, campo):
    """Convierte un valor a ``Decimal`` con un mensaje de error claro.

    Lanza:
        ValueError si el valor no es numérico.
    """
    try:
        return Decimal(str(valor))
    except (InvalidOperation, TypeError, ValueError) as exc:
        raise ValueError(f"{campo} debe ser un valor numérico.") from exc


def _filtrar_por(qs, campo, valor, modelo):
    """Filtra ``qs`` por una relación dada como instancia o ID.

    Recibe:
        qs: QuerySet a filtrar.
        campo: Nombre del lookup de la relación.
        valor: Instancia de ``modelo``, su PK o ``None``.
        modelo: Clase del modelo de la relación.

    Retorna:
        El QuerySet filtrado (o el mismo si ``valor`` es ``None``).

    Lanza:
        ValueError si el identificador no es válido.
    """
    if valor in (None, ""):
        return qs
    if isinstance(valor, modelo):
        return qs.filter(**{campo: valor})
    try:
        return qs.filter(**{f"{campo}_id": int(valor)})
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Identificador inválido para {campo}: {valor}.") from exc


# ============================================================
# API pública
# ============================================================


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
        QuerySet de ``OperacionMaquina`` activas ordenado por ``-creado_en``.

    Lanza:
        ValueError si un identificador o el resultado no son válidos.
    """
    qs = OperacionMaquina.objects.filter(
        paso__local__in=locales_operables(usuario), activo=True
    ).select_related(
        "paso",
        "paso__local",
        "paso__orden_produccion",
        "maquina",
        "operador_trabajador",
    )
    qs = _filtrar_por(qs, "paso", paso, PasoProduccion)
    qs = _filtrar_por(qs, "paso__orden_produccion", orden_produccion, OrdenProduccion)
    qs = _filtrar_por(qs, "maquina", maquina, Maquina)
    qs = _filtrar_por(qs, "operador_trabajador", operador, Trabajador)
    if resultado:
        if resultado not in ResultadoOperacion.values:
            raise ValueError(f"Resultado no admitido: {resultado}.")
        qs = qs.filter(resultado=resultado)
    return qs


@transaction.atomic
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

    La máquina se bloquea con ``select_for_update()`` para que dos
    operaciones simultáneas no pierdan horas al acumular.

    Recibe:
        paso: Instancia ``PasoProduccion`` en estado ``EN_PROCESO``.
        maquina: Instancia ``Maquina`` operativa en el mismo local del paso.
        operador_trabajador: Instancia ``hr.Trabajador``.
        duracion_minutos: Duración no negativa en minutos.
        resultado: Valor de ``ResultadoOperacion``.
        nota: Observación opcional.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``OperacionMaquina`` creada (con ``maquina`` actualizada).

    Lanza:
        PermissionDenied si el usuario no opera el local del paso.
        ValueError si el paso no está en proceso, la máquina no está
        operativa o es de otro local, el operador está inactivo o los
        datos son inválidos.
    """
    if usuario is not None and not acceso_local_permitido(usuario, paso.local):
        raise PermissionDenied(
            f"Sin acceso al local {paso.local.codigo} para registrar operaciones."
        )
    if not paso.activo or paso.estado != EstadoPasoProduccion.EN_PROCESO:
        raise ValueError("Solo se registran operaciones en pasos EN_PROCESO.")

    maquina = Maquina.objects.select_for_update().get(pk=maquina.pk)
    if not maquina.activo:
        raise ValueError(f"La máquina {maquina.codigo} está dada de baja.")
    if maquina.local_id != paso.local_id:
        raise ValueError(f"La máquina {maquina.codigo} no pertenece al local del paso.")
    if maquina.estado != EstadoMaquina.OPERATIVA:
        raise ValueError(
            f"La máquina {maquina.codigo} no está operativa ({maquina.estado})."
        )
    if not operador_trabajador.activo:
        raise ValueError("El operador está inactivo.")

    duracion = _a_decimal(duracion_minutos, "duracion_minutos")
    if duracion < 0:
        raise ValueError("La duración no puede ser negativa.")
    if resultado not in ResultadoOperacion.values:
        raise ValueError(f"Resultado no admitido: {resultado}.")
    nota = (nota or "").strip()
    if len(nota) > _LARGO_NOTA:
        raise ValueError(f"La nota admite como máximo {_LARGO_NOTA} caracteres.")

    operacion = OperacionMaquina.objects.create(
        paso=paso,
        maquina=maquina,
        operador_trabajador=operador_trabajador,
        duracion_minutos=duracion,
        resultado=resultado,
        nota=nota,
    )
    maquina.horas_operativas += _a_horas(duracion)
    maquina.save(update_fields=["horas_operativas", "actualizado_en"])
    return operacion


def total_horas_orden(orden):
    """Calcula el total de horas de máquina acumuladas en una orden de producción.

    Suma las operaciones activas de los pasos activos de la orden; las
    operaciones o pasos dados de baja no cuentan.

    Recibe:
        orden: Instancia ``OrdenProduccion``.

    Retorna:
        ``Decimal`` con el total de horas, cuantizado a 2 decimales
        (``Decimal("0.00")`` si no hay operaciones).
    """
    total_minutos = OperacionMaquina.objects.filter(
        paso__orden_produccion=orden,
        paso__activo=True,
        activo=True,
    ).aggregate(total=Sum("duracion_minutos"))["total"]
    return _a_horas(total_minutos or 0)
