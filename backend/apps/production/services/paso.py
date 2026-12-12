"""Servicios de pasos de producción (RF-30).

Dominio de Gaby: ruta secuencial multi-local de una orden. Cada paso se
ejecuta en un local distinto con su propio trabajador, y solo puede
iniciarse cuando el paso inmediatamente anterior está ``TERMINADO``.
"""

from django.core.exceptions import PermissionDenied
from django.db import IntegrityError, transaction
from django.utils import timezone

from backend.apps.core.models import Local
from backend.apps.production.choices import (
    EstadoOrdenProduccion,
    EstadoPasoProduccion,
    TipoPaso,
)
from backend.apps.production.models import OrdenProduccion, PasoProduccion
from backend.apps.production.permissions import (
    acceso_local_permitido,
    locales_operables,
)

_ESTADOS_SIN_MODIFICACION = (
    EstadoOrdenProduccion.TERMINADA,
    EstadoOrdenProduccion.ANULADA,
)


def _entero_positivo(valor, campo):
    """Convierte un valor a entero positivo con mensaje claro.

    Lanza:
        ValueError si no es un entero o no es positivo.
    """
    try:
        numero = int(valor)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"{campo} debe ser un número entero.") from exc
    if numero <= 0:
        raise ValueError(f"{campo} debe ser mayor que cero.")
    return numero


def _validar_alcance(usuario, local, accion):
    """Valida el alcance multi-local del usuario sobre un local.

    Lanza:
        PermissionDenied si el usuario no puede operar ese local.
    """
    if usuario is not None and not acceso_local_permitido(usuario, local):
        raise PermissionDenied(f"Sin acceso al local {local.codigo} para {accion}.")


def _resolver_local(local):
    """Acepta una instancia ``Local`` o su identificador y devuelve la instancia.

    Lanza:
        ValueError si el local no existe.
    """
    if isinstance(local, Local):
        return local
    try:
        return Local.objects.get(pk=local)
    except (Local.DoesNotExist, TypeError, ValueError) as exc:
        raise ValueError("El local indicado no existe.") from exc


def _validar_orden_abierta(orden):
    """Impide modificar pasos de una orden terminada o anulada.

    Lanza:
        ValueError si la orden ya no admite cambios.
    """
    if not orden.activo:
        raise ValueError(f"La orden {orden.codigo} está dada de baja.")
    if orden.estado in _ESTADOS_SIN_MODIFICACION:
        raise ValueError(
            f"La orden {orden.codigo} está en estado {orden.estado}."
        )


def _paso_bloqueado(paso):
    """Reobtiene el paso con bloqueo de fila para operar sin carreras."""
    return PasoProduccion.objects.select_for_update().get(pk=paso.pk)


def _filtrar_por(qs, campo, valor, modelo):
    """Filtra por instancia o identificador con ``ValueError`` uniforme.

    Lanza:
        ValueError si el identificador no es válido.
    """
    if valor is None:
        return qs
    if isinstance(valor, modelo):
        return qs.filter(**{campo: valor})
    try:
        return qs.filter(**{campo: int(valor)})
    except (TypeError, ValueError) as exc:
        raise ValueError(
            f"El identificador de {campo} no es válido."
        ) from exc


def listar_pasos(usuario, *, orden_produccion=None, local=None, estado=None):
    """Lista pasos activos visibles según alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        orden_produccion: ``OrdenProduccion`` o su ID opcional.
        local: ``Local`` o su ID opcional (valida alcance).
        estado: Valor de ``EstadoPasoProduccion`` opcional.

    Retorna:
        QuerySet de ``PasoProduccion``.

    Lanza:
        PermissionDenied si se filtra por un local no operable.
        ValueError si un identificador o estado no es válido.
    """
    qs = (
        PasoProduccion.objects.filter(
            activo=True, local__in=locales_operables(usuario)
        )
        .select_related("orden_produccion", "local", "trabajador")
        .order_by("orden_produccion_id", "orden_paso")
    )

    qs = _filtrar_por(qs, "orden_produccion", orden_produccion, OrdenProduccion)
    if local is not None:
        local = _resolver_local(local)
        _validar_alcance(usuario, local, "consultar pasos")
        qs = qs.filter(local=local)
    if estado:
        if estado not in EstadoPasoProduccion.values:
            raise ValueError(f"Estado de paso no admitido: {estado}.")
        qs = qs.filter(estado=estado)
    return qs


@transaction.atomic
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
    """Agrega un paso a la ruta de una orden abierta.

    Recibe:
        orden: Instancia ``OrdenProduccion``.
        orden_paso: Posición secuencial positiva dentro de la ruta.
        tipo: Valor de ``TipoPaso``.
        local: Instancia ``core.Local`` (o su ID) donde se ejecuta.
        trabajador: Instancia ``hr.Trabajador`` opcional.
        descripcion_tarea: Texto descriptivo opcional.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PasoProduccion`` creada.

    Lanza:
        PermissionDenied sin alcance sobre el local del paso.
        ValueError si hay datos inválidos, duplicados o la orden está cerrada.
    """
    orden = OrdenProduccion.objects.select_for_update().get(pk=orden.pk)
    _validar_orden_abierta(orden)
    local = _resolver_local(local)
    _validar_alcance(usuario, local, "agregar pasos")

    orden_paso = _entero_positivo(orden_paso, "orden_paso")
    if orden_paso > 32767:
        raise ValueError("La posición del paso no puede superar 32767.")
    if tipo not in TipoPaso.values:
        raise ValueError(f"Tipo de paso no admitido: {tipo}.")
    descripcion_tarea = (descripcion_tarea or "").strip()
    if len(descripcion_tarea) > 300:
        raise ValueError("La descripción no puede superar 300 caracteres.")
    if trabajador is not None and not trabajador.activo:
        raise ValueError("El trabajador indicado está dado de baja.")
    if PasoProduccion.objects.filter(
        orden_produccion=orden, orden_paso=orden_paso
    ).exists():
        raise ValueError(
            f"La orden ya tiene un paso en la posición {orden_paso}."
        )

    try:
        return PasoProduccion.objects.create(
            orden_produccion=orden,
            orden_paso=orden_paso,
            tipo=tipo,
            local=local,
            trabajador=trabajador,
            descripcion_tarea=descripcion_tarea,
        )
    except IntegrityError as exc:
        raise ValueError(
            f"La orden ya tiene un paso en la posición {orden_paso}."
        ) from exc


@transaction.atomic
def asignar_trabajador(paso, *, trabajador, usuario=None):
    """Asigna o reemplaza el trabajador responsable de un paso abierto.

    Recibe:
        paso: Instancia ``PasoProduccion``.
        trabajador: Instancia ``hr.Trabajador`` activa.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PasoProduccion`` actualizada.

    Lanza:
        PermissionDenied sin alcance sobre el local del paso.
        ValueError si el trabajador está inactivo o la orden está cerrada.
    """
    paso = _paso_bloqueado(paso)
    _validar_alcance(usuario, paso.local, "asignar trabajadores")
    _validar_orden_abierta(paso.orden_produccion)
    if trabajador is None:
        raise ValueError("Debe indicar el trabajador a asignar.")
    if not trabajador.activo:
        raise ValueError("El trabajador indicado está dado de baja.")

    paso.trabajador = trabajador
    paso.save(update_fields=["trabajador", "actualizado_en"])
    return paso


@transaction.atomic
def iniciar_paso(paso, *, usuario=None):
    """Inicia un paso ``PENDIENTE`` si el paso anterior ya terminó.

    Recibe:
        paso: Instancia ``PasoProduccion``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PasoProduccion`` en estado ``EN_PROCESO``.

    Lanza:
        PermissionDenied sin alcance sobre el local del paso.
        ValueError si la secuencia no se respeta o la orden está cerrada.
    """
    paso = _paso_bloqueado(paso)
    _validar_alcance(usuario, paso.local, "iniciar pasos")
    orden = paso.orden_produccion
    _validar_orden_abierta(orden)
    if not paso.activo:
        raise ValueError("El paso está dado de baja.")
    if paso.estado != EstadoPasoProduccion.PENDIENTE:
        raise ValueError(
            f"No se puede iniciar un paso en estado {paso.estado}."
        )

    anterior = (
        PasoProduccion.objects.filter(
            orden_produccion=orden,
            activo=True,
            orden_paso__lt=paso.orden_paso,
        )
        .order_by("-orden_paso")
        .first()
    )
    if anterior is not None and anterior.estado != EstadoPasoProduccion.TERMINADO:
        raise ValueError(
            f"El paso {anterior.orden_paso} debe estar TERMINADO antes de "
            f"iniciar el paso {paso.orden_paso}."
        )

    paso.estado = EstadoPasoProduccion.EN_PROCESO
    paso.iniciado_en = timezone.now()
    paso.save(update_fields=["estado", "iniciado_en", "actualizado_en"])

    if orden.estado == EstadoOrdenProduccion.CREADA:
        orden.estado = EstadoOrdenProduccion.EN_PRODUCCION
        orden.save(update_fields=["estado", "actualizado_en"])
    return paso


@transaction.atomic
def terminar_paso(paso, *, usuario=None):
    """Marca como ``TERMINADO`` un paso que está ``EN_PROCESO``.

    Recibe:
        paso: Instancia ``PasoProduccion``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PasoProduccion`` con ``terminado_en`` registrado.

    Lanza:
        PermissionDenied sin alcance sobre el local del paso.
        ValueError si el paso no está en proceso o la orden está cerrada.
    """
    paso = _paso_bloqueado(paso)
    _validar_alcance(usuario, paso.local, "terminar pasos")
    _validar_orden_abierta(paso.orden_produccion)
    if not paso.activo:
        raise ValueError("El paso está dado de baja.")
    if paso.estado != EstadoPasoProduccion.EN_PROCESO:
        raise ValueError(
            f"No se puede terminar un paso en estado {paso.estado}."
        )

    ahora = timezone.now()
    if paso.iniciado_en is not None and ahora < paso.iniciado_en:
        ahora = paso.iniciado_en
    paso.estado = EstadoPasoProduccion.TERMINADO
    paso.terminado_en = ahora
    paso.save(update_fields=["estado", "terminado_en", "actualizado_en"])
    return paso


@transaction.atomic
def actualizar_paso(paso, *, datos, usuario=None):
    """Actualiza tipo y descripción de un paso no terminado.

    Recibe:
        paso: Instancia ``PasoProduccion``.
        datos: Diccionario con ``tipo`` y/o ``descripcion_tarea``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PasoProduccion`` actualizada.

    Lanza:
        PermissionDenied sin alcance sobre el local del paso.
        ValueError si el paso está terminado o hay campos no editables.
    """
    paso = _paso_bloqueado(paso)
    _validar_alcance(usuario, paso.local, "modificar pasos")
    _validar_orden_abierta(paso.orden_produccion)
    if paso.estado == EstadoPasoProduccion.TERMINADO:
        raise ValueError("No se puede modificar un paso TERMINADO.")

    campos_editables = frozenset({"tipo", "descripcion_tarea"})
    no_editables = set(datos) - campos_editables
    if no_editables:
        raise ValueError(
            f"Campos no editables: {', '.join(sorted(no_editables))}."
        )

    if "tipo" in datos:
        if datos["tipo"] not in TipoPaso.values:
            raise ValueError(f"Tipo de paso no admitido: {datos['tipo']}.")
        paso.tipo = datos["tipo"]
    if "descripcion_tarea" in datos:
        descripcion = (datos["descripcion_tarea"] or "").strip()
        if len(descripcion) > 300:
            raise ValueError("La descripción no puede superar 300 caracteres.")
        paso.descripcion_tarea = descripcion
    paso.save(update_fields=["tipo", "descripcion_tarea", "actualizado_en"])
    return paso
