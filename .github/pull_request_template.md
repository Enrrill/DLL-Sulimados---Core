## Descripción

<!-- Qué cambia y por qué. Referencia al requerimiento: Refs: RF-XX -->

## Tipo de cambio

- [ ] `feat` — nueva funcionalidad
- [ ] `fix` — corrección de bug
- [ ] `refactor` — reestructuración sin cambio de comportamiento
- [ ] `docs` — solo documentación
- [ ] `test` — pruebas
- [ ] `build` / `ci` / `chore` — infraestructura

## Checklist de pruebas

- [ ] Los tests usan `backend.config.settings_test` y PostgreSQL local.
- [ ] No se ejecutó la suite contra Neon ni contra el `.env` de producción.
- [ ] Los fixtures compartidos están en `setUpTestData`.
- [ ] No hay `create_user` en `setUp` sin justificación.
- [ ] La suite completa tarda menos de 2 minutos.
- [ ] Se reporta el comando y el resultado de `pytest`.
- [ ] Se actualizó la documentación si cambió el entorno o las reglas.

Ver [15 Normas de pruebas](../docs/15-normas-de-pruebas.md).

## Checklist general

- [ ] `flake8 backend/ manage.py` sin errores.
- [ ] `python manage.py check` sin errores.
- [ ] Commits con Conventional Commits y `Refs: RF-XX`.
- [ ] Rama actualizada desde `develop` y sin conflictos.
