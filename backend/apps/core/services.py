"""Servicios de autenticacion del modulo nucleo (core)."""

from django.conf import settings
from django.core.cache import cache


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
