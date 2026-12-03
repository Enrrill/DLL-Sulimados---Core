"""Guardas globales de la suite de pruebas.

Se ejecutan una vez por sesión y fallan de forma explícita si alguien
intenta correr los tests con la configuración de producción: hasher
PBKDF2 (lento) o una base de datos remota (Neon).
"""

import pytest
from django.conf import settings

_HASHER_RAPIDO = "django.contrib.auth.hashers.MD5PasswordHasher"
_ENGINE_POSTGRES = "backend.common.pgschema"
_HOSTS_LOCALES = {"", "localhost", "127.0.0.1", "::1"}


@pytest.fixture(autouse=True, scope="session")
def validar_entorno_de_pruebas():
    """Impide ejecutar la suite con un entorno no aislado."""
    assert settings.PASSWORD_HASHERS == [_HASHER_RAPIDO], (
        "Los tests deben usar backend.config.settings_test y el hasher "
        "MD5PasswordHasher. No ejecutes pytest con los settings de "
        "producción: PBKDF2 tarda segundos por cada usuario creado."
    )

    database = settings.DATABASES["default"]
    assert database["ENGINE"] == _ENGINE_POSTGRES, (
        "Los tests requieren PostgreSQL local: las migraciones ejecutan "
        "CREATE SCHEMA y SQLite no lo soporta."
    )

    host = database.get("HOST", "")
    assert host in _HOSTS_LOCALES, (
        f"La base de datos de pruebas apunta a un host remoto ({host!r}). "
        "Usa PostgreSQL local; está prohibido ejecutar tests contra Neon."
    )
