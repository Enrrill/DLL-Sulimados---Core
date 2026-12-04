"""Configuración de Django exclusiva para la suite de pruebas.

No debe usarse en producción. Aísla los tests de ``.env`` y de Neon:

- Ignora ``DATABASE_URL`` para que ``pytest`` nunca cree la base de datos
  de pruebas en Neon.
- Fuerza PostgreSQL local porque las migraciones ejecutan ``CREATE SCHEMA``
  (SQLite no lo soporta).
- Sustituye el hasher PBKDF2 por MD5: en pruebas no se busca seguridad,
  sino evitar ~3 s de CPU por cada ``create_user``.
"""

import os

# Se fija antes de importar settings.py: el cargador de .env usa
# setdefault, así que estas variables prevalecen sobre el archivo .env.
os.environ["DATABASE_URL"] = ""
os.environ["DB_ENGINE"] = "django.db.backends.postgresql"

from .settings import *  # noqa: E402,F401,F403

# Solo para pruebas: MD5 no debe usarse en producción.
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

DATABASES["default"].setdefault("TEST", {})["NAME"] = os.environ.get(  # noqa: F405
    "TEST_DB_NAME", "test_dll_sublimados"
)
