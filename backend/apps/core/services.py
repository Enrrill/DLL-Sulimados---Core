"""Servicios de autenticacion y gestion del modulo nucleo (core)."""

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework.exceptions import ValidationError
from rest_framework_simplejwt.token_blacklist.models import (
    BlacklistedToken,
    OutstandingToken,
)

from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario


class LoginAttemptService:
    """Controla los intentos fallidos de inicio de sesion de un usuario.
    Cuenta los fallos en la cache e indica si el usuario esta bloqueado.
    """

    def __init__(self, username, ip_address=""):
        """Prepara el servicio para un usuario.
        Recibe el nombre de usuario escrito en el login y no retorna nada.
        """

        self.username = username.strip().lower()
        self.ip_address = str(ip_address).strip() or "unknown"
        self.max_attempts = getattr(settings, "LOGIN_MAX_ATTEMPTS", 5)
        self.lock_seconds = getattr(settings, "LOGIN_LOCK_SECONDS", 900)

    def _key(self):
        """Construye la clave de cache donde se guardan los fallos.
        No recibe nada y retorna la clave como texto.
        """

        return f"login_failures:{self.username}:{self.ip_address}"

    def register_failure(self):
        """Cuenta un intento fallido de inicio de sesion.
        No recibe nada y retorna el total de fallos acumulados
        """
        cache.add(self._key(), 0, timeout=self.lock_seconds)
        return cache.incr(self._key())

    def is_locked(self):
        """Indica si el usuario alcanzo el limite de intentos fallidos.
        No recibe nada y retorna true si el usuario esta bloqueado.
        """
        return cache.get(self._key(), 0) >= self.max_attempts

    def reset_attempts(self):
        """Reinicia el contador de intentos fallidos del usuario.
        No recibe nada y no retorna nada.
        """

        cache.delete(self._key())


def _validar_password(password, usuario=None):
    """Valida la contrasena con las reglas configuradas en Django.

    Recibe la contrasena y, opcionalmente, el usuario para comparar
    similitudes. Lanza ``ValidationError`` con los mensajes de Django.
    """

    try:
        validate_password(password, user=usuario)
    except DjangoValidationError as exc:
        raise ValidationError({"password": list(exc.messages)}) from exc


def _validar_alcance(rol, es_global, local):
    """Aplica las reglas de alcance de un usuario.

    Un administrador siempre es global. Un usuario no global debe tener
    un local asignado. Retorna el valor final de ``es_global``.
    """

    if rol == RolUsuario.ADMINISTRADOR:
        return True

    if not es_global and local is None:
        raise ValidationError(
            {"local": ["Un usuario no global debe tener un local asignado."]}
        )

    return es_global


def revocar_tokens(usuario):
    """Invalida todos los refresh tokens emitidos para un usuario.

    Recibe el usuario y no retorna nada. Se usa al cambiar o restablecer
    la contrasena para cerrar las sesiones abiertas.
    """

    for token in OutstandingToken.objects.filter(user=usuario):
        BlacklistedToken.objects.get_or_create(token=token)


def crear_usuario(datos):
    """Crea un usuario aplicando las reglas de rol y alcance.

    Recibe un diccionario validado con ``password`` incluido. Retorna la
    instancia creada.
    """

    datos = dict(datos)
    password = datos.pop("password", None)

    if not password:
        raise ValidationError({"password": ["La contrasena es obligatoria."]})

    rol = datos.get("rol", RolUsuario.VENDEDOR)
    datos["es_global"] = _validar_alcance(
        rol,
        datos.get("es_global", False),
        datos.get("local"),
    )
    _validar_password(password)

    return Usuario.objects.create_user(password=password, **datos)


def actualizar_usuario(usuario, datos):
    """Actualiza un usuario y, si corresponde, su contrasena.

    Recibe la instancia y un diccionario validado. Retorna la instancia
    actualizada. Al cambiar la contrasena revoca los refresh tokens.
    """

    datos = dict(datos)
    password = datos.pop("password", None)

    rol = datos.get("rol", usuario.rol)
    datos["es_global"] = _validar_alcance(
        rol,
        datos.get("es_global", usuario.es_global),
        datos.get("local", usuario.local),
    )

    for campo, valor in datos.items():
        setattr(usuario, campo, valor)

    if password:
        _validar_password(password, usuario)
        usuario.set_password(password)

    usuario.save()

    if password:
        revocar_tokens(usuario)

    return usuario


def actualizar_perfil(usuario, datos):
    """Actualiza solo los datos editables del perfil propio.

    Recibe la instancia y un diccionario validado sin campos de rol,
    alcance o local. Retorna la instancia actualizada.
    """

    for campo, valor in datos.items():
        setattr(usuario, campo, valor)

    usuario.save()
    return usuario


def cambiar_password(usuario, password_actual, password_nuevo):
    """Cambia la contrasena propia validando la actual.

    Recibe la instancia, la contrasena actual y la nueva. Retorna la
    instancia actualizada y revoca los refresh tokens.
    """

    if not usuario.check_password(password_actual):
        raise ValidationError(
            {"password_actual": ["La contrasena actual no es correcta."]}
        )

    if password_actual == password_nuevo:
        raise ValidationError(
            {"password_nuevo": ["La nueva contrasena debe ser diferente."]}
        )

    _validar_password(password_nuevo, usuario)
    usuario.set_password(password_nuevo)
    usuario.save(update_fields=["password", "actualizado_en"])
    revocar_tokens(usuario)
    return usuario


def restablecer_password(usuario, password):
    """Restablece la contrasena de un usuario desde administracion.

    Recibe la instancia y la nueva contrasena. Retorna la instancia
    actualizada y revoca los refresh tokens existentes.
    """

    _validar_password(password, usuario)
    usuario.set_password(password)
    usuario.save(update_fields=["password", "actualizado_en"])
    revocar_tokens(usuario)
    return usuario


def dar_de_baja_usuario(usuario):
    """Aplica borrado logico a un usuario y revoca sus tokens.

    Recibe la instancia y retorna la misma instancia desactivada.
    """

    usuario.activo = False
    usuario.save(update_fields=["activo", "actualizado_en"])
    revocar_tokens(usuario)
    return usuario


def reactivar_usuario(usuario):
    """Reactiva un usuario dado de baja.

    Recibe la instancia y retorna la misma instancia activa.
    """

    usuario.activo = True
    usuario.save(update_fields=["activo", "actualizado_en"])
    return usuario


def crear_local(datos):
    """Crea un local del negocio.

    Recibe un diccionario validado y retorna la instancia creada.
    """

    return Local.objects.create(**datos)


def actualizar_local(local, datos):
    """Actualiza los datos de un local.

    Recibe la instancia y un diccionario validado. Retorna la instancia
    actualizada.
    """

    for campo, valor in datos.items():
        setattr(local, campo, valor)

    local.save()
    return local


def dar_de_baja_local(local):
    """Aplica borrado logico a un local.

    Recibe la instancia y retorna la misma instancia desactivada.
    """

    local.activo = False
    local.save(update_fields=["activo", "actualizado_en"])
    return local


def reactivar_local(local):
    """Reactiva un local dado de baja.

    Recibe la instancia y retorna la misma instancia activa.
    """

    local.activo = True
    local.save(update_fields=["activo", "actualizado_en"])
    return local
