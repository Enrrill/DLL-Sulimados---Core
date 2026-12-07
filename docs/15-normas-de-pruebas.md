---
status: borrador
type: documento
tags:
  - pruebas
  - pytest
  - normativa
  - convenciones
  - especificacion
created: 2026-12-03
version: 0.1
---

# 15 Normas de pruebas

Reglas obligatorias para escribir y ejecutar pruebas en **DLL Sublimados**.
Se revisan en cada Pull Request. Su origen y la evidencia que las motivó
están documentados en la auditoría interna del fork.

## 1. Aislamiento del entorno

- Los tests se ejecutan siempre con
  `backend.config.settings_test`; `pyproject.toml` ya lo configura.
- **Prohibido** ejecutar `pytest` contra Neon, contra el `.env` de
  producción o contra una base de datos remota.
- La base de datos de pruebas es PostgreSQL local. SQLite no sirve porque
  las migraciones ejecutan `CREATE SCHEMA`.
- `DATABASE_URL` debe quedar vacía en el `.env` de desarrollo.
- `--reuse-db` está activo por defecto. Tras cambiar migraciones, ejecutar
  `pytest --create-db` para reconstruir la base de pruebas.
- Si se usa `python manage.py test`, pasar
  `--settings=backend.config.settings_test`.

```bash
pytest                      # reutiliza la BD de test
pytest --create-db          # obligatorio tras nuevas migraciones
pytest backend/apps/inventory/tests/test_lote.py -q
```

## 2. Hasher de contraseñas

- En tests se usa `MD5PasswordHasher` para que `create_user` no cueste
  segundos por usuario.
- Ese hasher vive **solo** en `settings_test.py`; nunca en producción.
- Si un test necesita verificar PBKDF2 de forma explícita, debe marcarse y
  justificarse en el PR.

## 3. Fixtures y datos de prueba

- Usar `setUpTestData` para datos compartidos e inmutables: usuarios,
  locales, categorías, unidades, productos y variantes que no cambian.
- Usar `setUp` solo para estado mutable por prueba: stock, lotes, guías,
  líneas y movimientos.
- **No crear usuarios en `setUp`** salvo justificación explícita.
- Si un objeto compartido se modifica en un test, llamar a
  `refresh_from_db()` o recrearlo en `setUp` para evitar contaminación
  entre tests.
- Preferir helpers o factorías locales sobre copiar y pegar el mismo
  escenario en varios archivos.

## 4. Tipo de prueba

| Tipo | Cuándo usarlo |
| --- | --- |
| `SimpleTestCase` | Lógica pura, sin base de datos ni red. |
| `TestCase` | Servicios y modelos que escriben en base de datos. |
| `APITestCase` | Solo endpoints REST, autenticación y serialización. |

No usar `APITestCase` para pruebas de servicios que no tocan la API.

## 5. Rendimiento

- La suite completa debe terminar en **menos de 2 minutos**.
- Un archivo de tests debe terminar en **menos de 30 segundos**.
- Un test individual que supere **1 segundo** debe justificarse en el PR.
- Si la suite se degrada, se abre una tarea de rendimiento antes de
  seguir agregando pruebas.

## 6. Determinismo

- Nada de `sleep`, esperas activas ni dependencias de red.
- Nada de llamadas reales a servicios externos: usar `mock` o dobles.
- No depender del reloj real: usar `timezone.localdate()` y fechas
  relativas, o congelar el tiempo cuando haga falta.
- Los tests no deben depender del orden de ejecución ni compartir estado
  mutable.

## 7. Cobertura mínima de un cambio

Todo cambio de negocio debe cubrir, según aplique:

- Camino feliz.
- Errores y validaciones.
- Permisos y alcance multi-local.
- Borrado lógico.
- Transacciones y reversas.
- Reglas de negocio del requerimiento (`Refs: RF-XX`).

## 8. Nomenclatura y estructura

- Un test = un comportamiento.
- Nombre descriptivo en español: `test_<acción>_<condición>_<resultado>`.
- Docstring breve en cada test explicando qué valida.
- Un archivo por dominio, siguiendo la estructura de `backend/apps/`.

## 9. Checklist de PR

El revisor comprueba:

1. ¿El PR incluye tests para el cambio?
2. ¿Los tests usan `settings_test` y PostgreSQL local?
3. ¿Los fixtures compartidos están en `setUpTestData`?
4. ¿Se evita `create_user` en `setUp` salvo justificación explícita?
5. ¿La suite completa tarda menos de 2 minutos?
6. ¿El autor reportó el comando y el resultado de `pytest`?
7. ¿Se actualizó la documentación de pruebas si cambió el entorno?

Un PR que incumpla estas reglas se devuelve al autor.

## 10. Referencias

- [13 Instalación y entorno local](13-instalacion-y-entorno-local.md)
- [11 Normas de código y POO](11-normas-de-codigo-y-poo.md)
- [14 Convenciones de commits](14-convenciones-de-commits.md)
- [PEP 8](referencias/pep-8.md)
