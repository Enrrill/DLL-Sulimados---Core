"""Servicios de gestión del parque de máquinas (RF-33).

Dominio de Pablo: CRUD de máquinas por local, cambio de estado operativo
y baja lógica. La lógica de negocio vive exclusivamente en este módulo.
"""

from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.db.models import Q

from backend.apps.core.models import Local
from backend.apps.production.choices import EstadoMaquina, TipoMaquina
from backend.apps.production.models import Maquina
from backend.apps.production.permissions import (
    acceso_local_permitido,
    locales_operables,
)

_CAMPOS_EDITABLES = frozenset({"codigo", "nombre", "local", "tipo"})


# ============================================================
# Helpers de validación
# ============================================================


def _validar_alcance(usuario, local, *, accion="operar"):
    """Valida el alcance multi-local del usuario sobre el local (RF-16).

    Recibe:
        usuario: Usuario autenticado o ``None`` en llamadas internas.
        local: ``Local`` sobre el que se opera.
        accion: Texto descriptivo para el mensaje de error.

    Lanza:
        PermissionDenied si el usuario no puede operar ese local.
    """
    if usuario is not None and not acceso_local_permitido(usuario, local):
        raise PermissionDenied(f"Sin acceso al local {local.codigo} para {accion}.")


def _validar_tipo(tipo):
    """Valida que el tipo pertenezca a ``TipoMaquina``.

    Lanza:
        ValueError si el tipo no está admitido.
    """
    if tipo not in TipoMaquina.values:
        raise ValueError(f"Tipo de máquina no admitido: {tipo}.")


def _validar_estado(estado):
    """Valida que el estado pertenezca a ``EstadoMaquina``.

    Lanza:
        ValueError si el estado no está admitido.
    """
    if estado not in EstadoMaquina.values:
        raise ValueError(f"Estado de máquina no admitido: {estado}.")


def _texto_obligatorio(valor, campo):
    """Normaliza un texto obligatorio quitando espacios.

    Recibe:
        valor: Texto recibido.
        campo: Nombre del campo para el mensaje de error.

    Retorna:
        El texto sin espacios a los lados.

    Lanza:
        ValueError si queda vacío.
    """
    texto = (valor or "").strip()
    if not texto:
        raise ValueError(f"El campo {campo} es obligatorio.")
    return texto


def _validar_codigo_unico(codigo, *, excluir_id=None):
    """Valida que el código no esté usado por otra máquina (activa o no).

    Lanza:
        ValueError si el código ya existe.
    """
    qs = Maquina.objects.filter(codigo=codigo)
    if excluir_id is not None:
        qs = qs.exclude(pk=excluir_id)
    if qs.exists():
        raise ValueError(f"Ya existe una máquina con el código {codigo}.")


def _resolver_local(valor):
    """Resuelve una instancia de ``Local`` o su identificador.

    Lanza:
        ValueError si el local no existe.
    """
    if isinstance(valor, Local):
        return valor
    try:
        return Local.objects.get(pk=valor)
    except (TypeError, ValueError, Local.DoesNotExist) as exc:
        raise ValueError("El local no existe.") from exc


def _validar_maquina_activa(maquina):
    """Impide operar sobre una máquina dada de baja.

    Lanza:
        ValueError si la máquina tiene ``activo=False``.
    """
    if not maquina.activo:
        raise ValueError(f"La máquina {maquina.codigo} está dada de baja.")


# ============================================================
# API pública
# ============================================================


def listar_maquinas(usuario, *, local=None, tipo=None, estado=None, search=None):
    """Lista máquinas activas filtradas por alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        local: ``Local`` opcional.
        tipo: Valor de ``TipoMaquina``.
        estado: Valor de ``EstadoMaquina``.
        search: Búsqueda por código o nombre.

    Retorna:
        QuerySet de ``Maquina`` ordenado por local y código.

    Lanza:
        PermissionDenied si se filtra por un local no operable.
        ValueError si el tipo o el estado no están admitidos.
    """
    qs = Maquina.objects.filter(
        local__in=locales_operables(usuario), activo=True
    ).select_related("local")

    if local is not None:
        _validar_alcance(usuario, local, accion="consultar máquinas")
        qs = qs.filter(local=local)
    if tipo:
        _validar_tipo(tipo)
        qs = qs.filter(tipo=tipo)
    if estado:
        _validar_estado(estado)
        qs = qs.filter(estado=estado)
    if search:
        termino = search.strip()
        qs = qs.filter(Q(codigo__icontains=termino) | Q(nombre__icontains=termino))
    return qs


def obtener_maquina(usuario, maquina_id):
    """Obtiene una máquina activa validando alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        maquina_id: ID de la ``Maquina``.

    Retorna:
        Instancia ``Maquina``.

    Lanza:
        ``Maquina.DoesNotExist`` si no existe o está dada de baja.
        PermissionDenied si la máquina pertenece a un local no operable.
    """
    maquina = Maquina.objects.select_related("local").get(pk=maquina_id, activo=True)
    _validar_alcance(usuario, maquina.local, accion="consultar máquinas")
    return maquina


@transaction.atomic
def crear_maquina(usuario, *, codigo, nombre, local, tipo="OTRO", estado="OPERATIVA"):
    """Crea una máquina asignada a un local operable por el usuario.

    Recibe:
        usuario: Usuario autenticado.
        codigo: Código único de máquina.
        nombre: Nombre descriptivo.
        local: Instancia ``core.Local``.
        tipo: Valor de ``TipoMaquina``.
        estado: Valor de ``EstadoMaquina``.

    Retorna:
        Instancia ``Maquina`` creada con ``horas_operativas = 0``.

    Lanza:
        PermissionDenied si el usuario no opera el local.
        ValueError si faltan datos, el código está repetido o el tipo
        o el estado no están admitidos.
    """
    _validar_alcance(usuario, local, accion="registrar máquinas")
    codigo = _texto_obligatorio(codigo, "código")
    nombre = _texto_obligatorio(nombre, "nombre")
    _validar_tipo(tipo)
    _validar_estado(estado)
    _validar_codigo_unico(codigo)

    return Maquina.objects.create(
        codigo=codigo,
        nombre=nombre,
        local=local,
        tipo=tipo,
        estado=estado,
    )


@transaction.atomic
def actualizar_maquina(maquina, *, datos, usuario=None):
    """Actualiza datos de una máquina existente validando scope local.

    El estado se cambia con ``cambiar_estado_maquina`` y las horas
    operativas solo con ``registrar_operacion``; ninguno es editable aquí.

    Recibe:
        maquina: Instancia ``Maquina``.
        datos: Diccionario con ``codigo``, ``nombre``, ``local`` o ``tipo``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``Maquina`` actualizada.

    Lanza:
        PermissionDenied si el usuario no opera el local actual o el nuevo.
        ValueError si hay campos no editables o datos inválidos.
    """
    _validar_alcance(usuario, maquina.local, accion="modificar máquinas")
    _validar_maquina_activa(maquina)

    no_editables = set(datos) - _CAMPOS_EDITABLES
    if no_editables:
        raise ValueError(f"Campos no editables: {', '.join(sorted(no_editables))}.")

    if "codigo" in datos:
        codigo = _texto_obligatorio(datos["codigo"], "código")
        _validar_codigo_unico(codigo, excluir_id=maquina.pk)
        maquina.codigo = codigo
    if "nombre" in datos:
        maquina.nombre = _texto_obligatorio(datos["nombre"], "nombre")
    if "tipo" in datos:
        _validar_tipo(datos["tipo"])
        maquina.tipo = datos["tipo"]
    if "local" in datos:
        local = _resolver_local(datos["local"])
        _validar_alcance(usuario, local, accion="trasladar máquinas")
        maquina.local = local

    maquina.save()
    return maquina


@transaction.atomic
def cambiar_estado_maquina(maquina, *, estado, usuario=None):
    """Cambia el estado operativo de una máquina (``OPERATIVA``, ``MANTENIMIENTO``, ``INACTIVA``).

    Recibe:
        maquina: Instancia ``Maquina``.
        estado: Nuevo valor de ``EstadoMaquina``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``Maquina`` actualizada.

    Lanza:
        PermissionDenied si el usuario no opera el local de la máquina.
        ValueError si el estado no está admitido, es el mismo que el
        actual o la máquina está dada de baja.
    """
    _validar_alcance(usuario, maquina.local, accion="cambiar el estado de máquinas")
    _validar_maquina_activa(maquina)
    _validar_estado(estado)
    if maquina.estado == estado:
        raise ValueError(f"La máquina {maquina.codigo} ya está en estado {estado}.")

    maquina.estado = estado
    maquina.save(update_fields=["estado", "actualizado_en"])
    return maquina


@transaction.atomic
def desactivar_maquina(maquina, *, usuario=None):
    """Realiza baja lógica (``activo=False``) de una máquina.

    Las operaciones registradas se conservan como historial.

    Recibe:
        maquina: Instancia ``Maquina``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``Maquina`` desactivada.

    Lanza:
        PermissionDenied si el usuario no opera el local de la máquina.
        ValueError si la máquina ya estaba dada de baja.
    """
    _validar_alcance(usuario, maquina.local, accion="dar de baja máquinas")
    _validar_maquina_activa(maquina)

    maquina.activo = False
    maquina.save(update_fields=["activo", "actualizado_en"])
    return maquina
