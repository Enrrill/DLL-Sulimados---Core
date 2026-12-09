# Auditoría — PRs 18 a 25 del repositorio principal

**Fecha:** 2026-12-09
**Alcance:** Pull requests #18 a #25 de `Marcelo3246/Sublimaciones` (repositorio principal) y su estado en `Enrrill/DLL-Sulimados---Core`.
**Estado:** ejecutada y cerrada sobre `develop` (`ae5f111`) el 2026-12-09.
**Punto de partida:** `develop` del fork en `ae5f111` (2026-12-09).

---

## 1. Objetivo y alcance

Auditar el trabajo **ajeno a las ramas de este fork** para verificar tres cosas:

1. **Integridad:** lo que cada PR dice haber subido existe realmente en `develop` y no se perdió al integrarlo.
2. **Funcionalidad:** los endpoints, servicios y pantallas que introdujo cada PR funcionan sobre el estado actual del proyecto.
3. **Documentación:** los documentos que acompañan a cada PR coinciden con el código y siguen las convenciones del repositorio.

### Qué no se audita aquí

- El Hito 1 y el Hito 2 propios del fork (`sales` pedidos/facturación y `production` máquinas/operaciones), implementados en `feature/api-sales-pedidos-enrrill`, `feature/api-production-maquinas-pablo` y en `develop`.
- La integración del frontend de Ventas con el backend real. Está **diferida por decisión del equipo**: se hará cuando Gaby y Luis cierren sus hitos y Enrrill cierre el Hito 2, y todo se enviará junto en el PR de consolidación hacia `upstream/develop`.
- `purchasing`, `pricing`, `documents` y `reports` como módulos completos. De `reports` solo se audita el PR #22, que está abierto.

---

## 2. Contexto de repositorios y commits

| Repositorio | Rol | Rama auditada |
| --- | --- | --- |
| `Marcelo3246/Sublimaciones` | Repositorio principal (origen) | `develop` (`7736b29`) |
| `Enrrill/DLL-Sulimados---Core` | Fork de trabajo | `develop` (`ae5f111`) |

`develop` del fork ya contiene **todos** los PR mergeados del principal. Se verificó que los merge commits son ancestros:

| PR | Merge commit | Presente en `develop` |
| --- | --- | --- |
| #18 | `65b8b47` | Sí |
| #20 | `7736b29` | Sí |
| #21 | `0e38b99` | Sí |
| #23 | `4c9afe7` | Sí |
| #24 | `164679d` | Sí |
| #25 | `cb49b08` | Sí |

Comprobación reproducible:

```bash
cd /home/enrrill/Documentos/GitHub/DLL-Sulimados---Core
for c in 65b8b47 0e38b99 4c9afe7 164679d cb49b08 7736b29; do
  git merge-base --is-ancestor "$c" HEAD && echo "$c OK" || echo "$c FALTA"
done
```

---

## 3. Qué se subió realmente

### 3.1 Resumen

| PR | Estado | Autor | Tamaño | Naturaleza real |
| --- | --- | --- | --- | --- |
| **#18** | MERGED | Jorge | 19 archivos, +1413/−53 | Backend `core`: auth JWT, permisos por rol/local, configuración y docs |
| **#19** | **CLOSED** | Gaby | 49 archivos, +6610/−31 | Backend de inventario alternativo; **no se fusionó** |
| **#20** | MERGED | Oliver | 21 archivos, +3207/−4 | **Solo frontend** de Ventas con datos mock |
| **#21** | MERGED | Enrrill | 58 archivos, +7913/−55 | Backend completo de `inventory` + fixes de auditoría + infra de tests |
| **#22** | **OPEN** | Gustavo | 9 archivos, +491/−6 | Backend `reports` (métricas) + pantalla de dashboard; **no integrado** |
| **#23** | MERGED | Angel | 6 archivos, +241/−40 | Backend `core`: control de intentos fallidos de login |
| **#24** | MERGED | Jorge | 1 archivo, +37 | Solo documentación de autenticación |
| **#25** | MERGED | Jorge | 1 archivo, +51 | Solo documentación de integración y pruebas |

### 3.2 Detalle por PR

#### PR #18 — `feat(core): integrar autenticación, permisos y reconciliación de feature-jorge`

- **Backend:** `core/permissions.py`, `core/views.py`, `core/serializers.py`, `core/urls.py`, `core/tests.py`, `config/settings.py`, `config/urls.py` y `common/pgschema/introspection.py`.
- **Frontend:** `services/auth.js` (manejo de sesión).
- **Docs:** `15-verificacion-de-conflictos-pr.md`, `18-reconciliacion-integracion-feature-jorge.md`, `19-integracion-backend-pr-14.md`, `20-integracion-origin-develop-en-feature-jorge.md`, `Logica_Autenticacion.md`, `Validacion_usuario_contrasenia.md`, `pruebas-flujo-login-tokens-permisos.md`.
- **Advertencia del propio PR:** las pruebas de `core` no se ejecutaron por no haber PostgreSQL local. Sus documentos lo dicen explícitamente ("las pruebas no ejecutables no deben interpretarse como aprobadas").
- **Qué debe verificarse:** que `es_global` incluya al rol administrador, que `/core/usuarios/` y `/core/locales/` estén restringidos a admin, que el perfil sea del usuario autenticado y que el logout revoque el refresh token.

#### PR #20 — `feat(ventas): módulo completo de Ventas y Pedidos (UI + mocks)`

- **Naturaleza:** exclusivamente frontend. No toca `backend/`.
- **Archivos nuevos:** `features/ventas/**`, componentes compartidos (`BadgeEstado`, `ModalConfirm`, `MontoDobleMoneda`, `TimelineEstados`), logo y rutas/menú.
- **Dependencia crítica:** `features/ventas/api/pedidosApi.js` llama a `/api/ventas/...`, una ruta que **no existe** en el backend; usa datos de respaldo y `VITE_AUTH_MOCK`.
- **Decisión vigente:** no se integra todavía. La UI queda con mocks hasta cerrar los hitos de Gaby y Luis y el Hito 2.

#### PR #21 — `Feature(inventario) fixes e integración de inventario`

- **Backend:** paquete completo de `inventory`:
  - `services/`: `lote.py`, `movimientos.py`, `stock.py`, `transferencia.py`, `valorizacion.py`.
  - `serializers/`: `catalogo.py`, `lote.py`, `stock.py`, `transferencia.py`, `valorizacion.py`.
  - `views_lote.py`, `views_stock.py`, `views_transferencia.py`, `views_valorizacion.py`.
  - Migraciones `0004` (estado/motivo de lote) y `0005` (motivo de rechazo y cantidad recibida).
  - `permissions.py`, `choices.py`, ajustes de `models.py` y `urls.py`.
- **Infraestructura de pruebas:** `backend/config/settings_test.py`, `conftest.py`, `--reuse-db`, `setUpTestData`, `docs/15-normas-de-pruebas.md`.
- **Docs:** auditorías de inventario y actualización de `docs/12`, `docs/13`, `docs/neon.md`.
- **Advertencia del propio PR:** la migración `0005` **no se aplicó a Neon** desde esa rama.
- **Qué debe verificarse:** stock, movimientos, ciclo de lotes, transferencias (despacho/recepción/rechazo/reversa), valorización, niveles mínimos y alertas; que las migraciones estén aplicadas y que los servicios coincidan con el DDL.

#### PR #23 — `feat(core): gestiona credenciales incorrectas en el login`

- **Backend:** `core/login_views.py` (`LoginView`), `core/services.py` (`LoginAttemptService`), `core/test_login.py`, `config/urls.py`.
- **Regla implementada:** 5 intentos fallidos por usuario + IP, bloqueo de 900 s con `HTTP 429`, mensaje genérico `HTTP 401` y reinicio del contador al iniciar sesión correctamente.
- **Docs:** crea `docs/autenticacion-y-sesiones.md` (además de un `.docs/` duplicado que se movió después).
- **Qué debe verificarse:** que el endpoint `/api/v1/auth/token/` use `LoginView`, los códigos 401/429, el reinicio del contador, el comportamiento de la caché y el manejo de `X-Forwarded-For`.

#### PR #24 — `docs(auth): documenta JWT, cierre de sesión y dependencias`

- Solo añade documentación de sesión (37 líneas).
- **Qué debe verificarse:** que sus afirmaciones coincidan con `services/auth.js` (el frontend sí invoca el logout) y con `config/urls.py`.

#### PR #25 — `Documentar integración de rama y validación de autenticación`

- Solo añade `docs/registro-integracion-rama-y-validacion-pruebas.md`.
- **Qué debe verificarse:** que el registro de validación refleje la ejecución real de la suite y no quede como "pendiente por falta de PostgreSQL". En el fork ya se actualizó, pero hay que confirmar que el PR del principal no se tomó como prueba de validación.

### 3.3 PRs no integrados

#### PR #19 — `feat(inventory): integra backend de inventario y corrige hallazgos de auditoría` (CLOSED)

- Contiene 49 archivos y +6610 líneas, pero **se cerró sin fusionar**.
- Su contenido quedó cubierto por el PR #21.
- **Qué debe verificarse:** que ninguna funcionalidad exclusiva de #19 se haya perdido. Comparar el listado de archivos de #19 contra `develop` y contra #21.

#### PR #22 — `feat(reports): agrega servidor y metricas del dashboard` (OPEN)

- Backend: `reports/services.py` (226 líneas), `views.py`, `serializers.py`, `urls.py`, `tests.py`.
- Frontend: `features/reportes/api/metricasApi.js`, `MetricasGenerales.jsx`, `useMetricas.js` y `DashboardPage.jsx`.
- No está en `develop`: `backend/apps/reports/urls.py` sigue vacío y no existe `reports/services.py`.
- **Qué debe verificarse:** que aplique limpio sobre el `develop` actual, que sus pruebas pasen y que no pise el dashboard existente. El propio PR reconoce que `pytest` no se ejecutó completo.

---

## 4. Observaciones preliminares

Estas observaciones se obtuvieron revisando el estado del repositorio, sin ejecutar todavía la auditoría completa. Deben confirmarse o descartarse en la sección 5.

| ID | Severidad | Observación |
| --- | --- | --- |
| O-01 | Media (diferida) | La UI de Ventas del PR #20 consume `/api/ventas`, que no existe. Queda con mocks por decisión del equipo; no es un defecto a corregir ahora, pero debe quedar registrado para la integración futura con `/api/v1/sales/`. |
| O-02 | Media | El PR #22 está abierto: no hay métricas de dashboard en `develop` (`reports/urls.py` vacío). |
| O-03 | Baja | El PR #19 se cerró sin fusionar. Hay que confirmar que #21 cubrió todo su alcance. |
| O-04 | Media | Tres archivos del PR #21 no existen en `develop`: `inventory/serializers.py`, `inventory/serializers/catalogo.py` y `inventory/tests/test_catalogo.py`. El commit `fd22cb3` los eliminó al mover el catálogo a la app `catalog` (con `catalog/tests/test_api.py`, 462 líneas). Debe verificarse que no se perdió funcionalidad. |
| O-05 | Media | Los docs #18 y #19 admiten que las pruebas de `core` no se ejecutaron. Hay que ejecutarlas ahora con PostgreSQL local. |
| O-06 | Baja | Documentación: numeración duplicada (`15-normas-de-pruebas` / `15-verificacion-de-conflictos-pr`; `18-reconciliacion` / `18-resumen`) y documentos que no aparecen en `docs/00-indice-del-sistema.md`. |
| O-07 | Media (seguridad) | El PR #23 toma la IP de `X-Forwarded-For` sin validar que venga de un proxy de confianza. Un cliente podría evadir el bloqueo cambiando la cabecera. |
| O-08 | Media | La migración `inventory/0005` no se aplicó a Neon desde la rama del PR #21. Verificar `showmigrations` en local y en Neon. |
| O-09 | Baja | El contador de bloqueo usa la caché por defecto (`LocMemCache`): no se comparte entre procesos ni sobrevive reinicios. En producción haría falta una caché compartida. |

---

## 5. Pasos para auditar

### 5.1 Preparación del entorno

Requisitos: PostgreSQL local, `venv` del repositorio y `.env` con `DB_*`. **Nunca** ejecutar la suite contra Neon.

```bash
cd /home/enrrill/Documentos/GitHub/DLL-Sulimados---Core
source venv/bin/activate
export DB_PASSWORD=$(grep '^DB_PASSWORD=' .env | cut -d= -f2- | tr -d '"')
export DB_NAME=dll_sublimados DB_USER=enrrill DB_HOST=localhost DB_PORT=5432
export DB_ENGINE=django.db.backends.postgresql DEBUG=True
export SECRET_KEY=test-only-secret-key ALLOWED_HOSTS=localhost,testserver
```

### 5.2 Línea base del repositorio

Estado de referencia al escribir esta auditoría: **403 pruebas pasando**.

```bash
python manage.py check
python manage.py makemigrations --check --dry-run
flake8 backend/ manage.py
pytest -q --reuse-db
pytest -q --create-db        # solo si se tocaron migraciones

cd frontend
npm run lint
npm run build
cd ..
```

Resultado esperado: `check` sin issues, `No changes detected`, `flake8` sin salida, suite verde y build correcto.

### 5.3 Integridad: ¿están todos los archivos de los PR mergeados?

```bash
for n in 18 21 23; do
  echo "--- PR #$n ---"
  gh pr view $n --repo Marcelo3246/Sublimaciones --json files --jq '.files[].path' |
    while read -r p; do
      [ -n "$p" ] && { git cat-file -e "HEAD:$p" 2>/dev/null || echo "FALTA $p"; }
    done
done
```

Esperado: los únicos faltantes deben ser los tres archivos de O-04. Cualquier otro faltante es un hallazgo.

Para verificar que O-04 no perdió funcionalidad:

```bash
git show fd22cb3 --stat -- backend/apps/inventory backend/apps/catalog
grep -rn "class .*Test" backend/apps/catalog/tests/
grep -n "ViewSet" backend/apps/catalog/urls.py backend/apps/catalog/views.py
```

### 5.4 PR #18 — Autenticación y permisos (`core`)

```bash
pytest -q backend/apps/core --reuse-db
```

Revisión manual:

- `backend/apps/core/permissions.py`: `es_global` debe devolver `True` para superusuario, `es_global=True` y rol `admin`.
- `backend/apps/core/views.py`: usuarios y locales solo para admin; perfil para el usuario autenticado.
- `backend/config/settings.py`: tiempos de vida del access/refresh token de SimpleJWT.
- `backend/config/urls.py`: login, refresh y logout apuntando a las vistas correctas.

Pruebas HTTP (ver 5.10): `GET /api/v1/core/perfil/` y `GET /api/v1/core/usuarios/` con admin y con vendedor.

### 5.5 PR #21 — Backend de inventario

```bash
pytest -q backend/apps/inventory --reuse-db
python manage.py showmigrations inventory
```

Revisión manual:

- Servicios de `inventory/services/` frente a los endpoints de `inventory/urls.py`.
- Reglas de lote: entrada, consumo, desperdicio (con motivo obligatorio) y reversas.
- Transferencias: despacho → recepción/rechazo, con `motivo_rechazo` y `cantidad_recibida`.
- Valorización por promedio ponderado, niveles mínimos y alertas.
- Integridad de stock: ninguna operación debe dejar `Stock` negativo ni saltarse el borrado lógico.
- Migraciones `0004` y `0005` aplicadas localmente; comparar contra Neon (solo lectura):

```bash
DATABASE_URL=$DATABASE_URL_UNPOOLED python manage.py showmigrations inventory
```

### 5.6 PR #23 — Login con intentos fallidos

```bash
pytest -q backend/apps/core/test_login.py --reuse-db
```

Pruebas HTTP (con caché limpia entre escenarios):

1. Credenciales válidas → `200` con `access` y `refresh`.
2. Credenciales inválidas → `401` con mensaje genérico.
3. Repetir 5 veces → el sexto intento responde `429`.
4. Iniciar sesión correctamente tras el bloqueo → el contador se reinicia.
5. Cambiar `X-Forwarded-For` en cada intento → documentar si el bloqueo se evade (O-07).

Verificar en `settings.py` que exista caché compartida para producción o dejar constancia de O-09.

### 5.7 PR #20 — Frontend de Ventas

```bash
cd frontend
npm run lint
npm run build
grep -rn "api/ventas\|VITE_AUTH_MOCK" src/features/ventas src/services
```

Verificar que:

- El build compile y las rutas `/ventas/*` carguen.
- No se hayan añadido llamadas a endpoints inexistentes fuera de `pedidosApi.js`.
- Se comprenda que los datos son mock y que la integración real queda diferida.

### 5.8 PR #22 — Simulación sobre un worktree

No fusionar en `develop` todavía.

```bash
git fetch upstream refs/pull/22/head:audit/pr22
git worktree add /tmp/opencode/audit/pr22 origin/develop
cd /tmp/opencode/audit/pr22
git merge --no-commit --no-ff audit/pr22
# resolver conflictos si aparecen y ejecutar:
pytest -q --reuse-db
python manage.py check
flake8 backend/apps/reports
git merge --abort
cd /home/enrrill/Documentos/GitHub/DLL-Sulimados---Core
git worktree remove /tmp/opencode/audit/pr22 --force
```

Registrar: conflictos, pruebas que fallan y si `reports/urls.py` queda montado en `/api/v1/reports/`.

### 5.9 Documentación (#24 y #25 y docs de #18)

1. Contrastar cada afirmación de `docs/autenticacion-y-sesiones.md` con `frontend/src/services/auth.js` y `backend/config/urls.py`.
2. Revisar `docs/registro-integracion-rama-y-validacion-pruebas.md`: no debe afirmar que no se validó si la suite ya pasó.
3. Verificar que los docs de #18 (`15-verificacion…`, `18-reconciliacion…`, `19-integracion…`, `20-integracion…`) sigan siendo ciertos tras los cambios de #23.
4. Documentos no indexados en `docs/00-indice-del-sistema.md`:

```bash
for f in docs/*.md; do
  grep -q "$(basename "$f")" docs/00-indice-del-sistema.md || echo "NO INDEXADO $f"
done
```

5. Numeración duplicada: decidir si se renombra (`15-verificacion-*`, `18-reconciliacion-*`) o se deja como registro histórico.

### 5.10 Smoke tests HTTP

Con el backend en `python manage.py runserver` y un usuario admin de prueba:

```bash
BASE=http://localhost:8000
TOKEN=$(curl -s -X POST "$BASE/api/v1/auth/token/" \
  -H 'Content-Type: application/json' \
  -d '{"nombre_usuario":"admin","password":"<clave>"}' |
  python -c 'import sys,json; print(json.load(sys.stdin)["access"])')

probar() { curl -s -o /dev/null -w "%{http_code}  $2\n" -H "Authorization: Bearer $TOKEN" "$BASE$1"; }
```

| Endpoint | Método | Esperado |
| --- | --- | --- |
| `/api/v1/auth/token/` | POST | 200 (401 credenciales malas; 429 tras bloqueo) |
| `/api/v1/auth/token/refresh/` | POST | 200 |
| `/api/v1/auth/token/logout/` | POST | 200 y refresh revocado |
| `/api/v1/core/perfil/` | GET | 200 |
| `/api/v1/core/usuarios/` | GET | 200 admin / 403 vendedor |
| `/api/v1/core/locales/` | GET | 200 |
| `/api/v1/inventory/stocks/` | GET | 200 |
| `/api/v1/inventory/movimientos/` | GET | 200 |
| `/api/v1/inventory/lotes/` | GET | 200 |
| `/api/v1/inventory/guias-transferencia/` | GET | 200 |
| `/api/v1/inventory/niveles-minimos/` | GET | 200 |
| `/api/v1/inventory/alertas-stock/` | GET | 200 |
| `/api/v1/inventory/valorizacion/` | GET | 200 |
| `/api/v1/reports/` | GET | 404 hasta integrar #22 |

Los listados deben devolver el sobre de paginación `{count, next, previous, results}` y respetar el alcance multi-local.

---

## 6. Resultados de la ejecución

### 6.1 Línea base, integridad y pruebas

| PR | Comprobación | Esperado | Obtenido | Evidencia | Veredicto |
| --- | --- | --- | --- | --- | --- |
| Base | Ancestros en `develop` (`ae5f111`) | 6 commits OK | 6/6 OK | `git merge-base --is-ancestor` (`65b8b47`, `0e38b99`, `4c9afe7`, `164679d`, `cb49b08`, `7736b29`) | Pasa |
| Base | `manage.py check` y `makemigrations --check` | Sin issues / sin cambios | Sin issues / `No changes detected` | Ejecutado en `venv` contra PostgreSQL | Pasa |
| Base | `flake8 backend/ manage.py` | Sin salida | Sin salida (exit 0) | Ejecutado sobre todo el backend | Pasa |
| Base | `pytest -q --reuse-db` (suite completa) | Verde (403+) | `403 passed, 4 subtests passed in 9.10s` | PostgreSQL local (`settings_test`) | Pasa |
| Base | `npm run lint` y `npm run build` | Sin errores | `oxlint`: 0 warnings, 0 errors (159 archivos); `vite build`: 379 módulos en 565 ms | Ejecutado en `frontend/` | Pasa |
| #18 | `pytest backend/apps/core` | Verde | `242 passed in 5.40s` (junto con `inventory` y `catalog`) | PostgreSQL local (`settings_test`) | Pasa |
| #18 | `es_global` incluye admin | Sí | Sí | `backend/apps/core/permissions.py:9-21` (`is_superuser or es_global or rol == ADMINISTRADOR`) | Pasa |
| #18 | `/core/usuarios/` solo admin | 403 vendedor | 200 admin / 403 vendedor | `UsuarioViewSet` (`SoloAdministrador`) y smoke test HTTP | Pasa |
| #19 | Cobertura de archivos en `develop` (#19 CLOSED) | Cubierto por #21 | 46 presentes; solo faltan los 3 de O-04 | `gh pr view 19` vs `HEAD` | Descartado (cubierto por #21) |
| #21 | `pytest backend/apps/inventory` | Verde | Verde (parte de `242 passed`) | PostgreSQL local (`settings_test`) | Pasa |
| #21 | Migraciones `0004`/`0005` aplicadas | Sí (local y Neon) | `[X]` `0001`..`0005` en local y en Neon | `showmigrations inventory` local y `DATABASE_URL_UNPOOLED` | Pasa (O-08 resuelta) |
| #21 | Archivos de #21 presentes | Salvo O-04 | Solo faltan los 3 de O-04 | `gh pr view 21` vs `HEAD`; `fd22cb3` movió catálogo a `catalog` (8 ViewSets, 462 líneas en `catalog/tests/test_api.py`) | Pasa |
| #23 | `pytest backend/apps/core/test_login.py` | Verde | `7 passed in 0.36s` | PostgreSQL local (`settings_test`) | Pasa |
| #23 | Sexto intento fallido | 429 | `429` (`Demasiados intentos fallidos. Intenta mas tarde.`) | `test_login.py` y smoke test HTTP contra `runserver` | Pasa |
| #23 | Contador se reinicia al entrar | Sí | Sí | 2 fallos -> login `200` -> requirió 5 nuevos fallos antes de devolver `429` | Pasa |
| #23 | Evasión por `X-Forwarded-For` y caché | Verificar O-07 / O-09 | Confirmadas ambas | Login con otro `X-Forwarded-For` devolvió `200` tras bloqueo; `settings.py` usa `LocMemCache` por defecto | Hallazgo (H-01, H-04) |
| #20 | `npm run build` y aislamiento de mocks | OK | Build OK; `/api/ventas/*` aislado en `pedidosApi.js` | `grep` en `frontend/src` (`pedidosApi.js:211-293`) y rutas `/ventas/*` en `router.jsx` | Pasa (diferido) |
| #22 | Merge simulado sin conflictos | Sí | Merge limpio (`0` conflictos); `check` y `flake8` limpios; `7 passed` en `reports`; `410 passed` en suite | Worktree temporal `/tmp/opencode/audit/pr22` sobre `ae5f111` | Listo para integrar |
| Docs | Afirmaciones coinciden con código | Sí | #24 y #25 coinciden; docs históricos de #18 desactualizados y 12 docs sin indexar | Revisión manual de `autenticacion-y-sesiones.md`, `registro-integracion...md` y `00-indice-del-sistema.md` | Parcial (H-05) |

### 6.2 Smoke tests HTTP (`runserver` local)

Ejecutados contra `python manage.py runserver 127.0.0.1:8000` con base local `dll_sublimados` y usuarios temporales de auditoría eliminados al finalizar:

| Endpoint | Método | Esperado | Obtenido | Detalle |
| --- | --- | --- | --- | --- |
| `/api/v1/auth/token/` | POST | 200 (401 mala / 429 bloqueo) | 200 / 401 / 429 | Retorna `{refresh, access}`; 401 genérico; 429 al 6.º fallo |
| `/api/v1/auth/token/refresh/` | POST | 200 | 200 | Devuelve nuevo `access` |
| `/api/v1/auth/token/logout/` | POST | 200 y refresh revocado | 200 (`{}`) | Reusar `refresh` luego responde `401` (`token_not_valid`) |
| `/api/v1/core/perfil/` | GET | 200 | 200 | Devuelve perfil del usuario autenticado |
| `/api/v1/core/usuarios/` | GET | 200 admin / 403 vendedor | 200 admin / 403 vendedor | Paginado `{count, next, previous, results}` |
| `/api/v1/core/locales/` | GET | 200 | 200 | Admin `count=3`; vendedor `count=1` (alcance multi-local) |
| `/api/v1/inventory/stocks/` | GET | 200 | 200 | Paginado `{count, next, previous, results}` |
| `/api/v1/inventory/movimientos/` | GET | 200 | 200 | Paginado `{count, next, previous, results}` |
| `/api/v1/inventory/lotes/` | GET | 200 | 200 | Paginado `{count, next, previous, results}` |
| `/api/v1/inventory/guias-transferencia/` | GET | 200 | 200 | Paginado `{count, next, previous, results}` |
| `/api/v1/inventory/niveles-minimos/` | GET | 200 | 200 | Paginado `{count, next, previous, results}` |
| `/api/v1/inventory/alertas-stock/` | GET | 200 | 200 (`list`) | Devuelve arreglo JSON sin sobre de paginación (ver H-06) |
| `/api/v1/inventory/valorizacion/` | GET | 200 | 200 | Paginado `{count, next, previous, results}` |
| `/api/v1/reports/` | GET | 404 hasta integrar #22 | 404 | Confirmado sin rutas activas en `reports/urls.py` |

---

## 7. Hallazgos

| ID | Severidad | PR | Descripción | Evidencia | Acción propuesta |
| --- | --- | --- | --- | --- | --- |
| H-01 | Media (seguridad) | #23 | Confirma O-07: `LoginView._get_client_ip` lee `HTTP_X_FORWARDED_FOR` sin validar si proviene de un proxy de confianza, permitiendo evadir el bloqueo `429` cambiando la cabecera. | `backend/apps/core/login_views.py:17-24`; smoke test HTTP: bloqueado con `203.0.113.10`, respondió `200` enviando `X-Forwarded-For: 203.0.113.99`. | Validar `REMOTE_ADDR` contra lista blanca (`TRUSTED_PROXIES`) antes de aceptar `X-Forwarded-For` o usar solo `REMOTE_ADDR` cuando no haya proxy inverso. |
| H-02 | Media | #22 | Confirma O-02: PR #22 (`reports` + métricas del dashboard) sigue abierto y `/api/v1/reports/` devuelve `404` en `develop`. La simulación aplica sin conflictos y pasa todas las pruebas. | `backend/apps/reports/urls.py` vacío; simulación en worktree sobre `ae5f111`: `0` conflictos, `flake8` y `check` limpios, `410 passed`. | Revisar e integrar PR #22 en `develop` para habilitar `dashboard/` y `metrics/`. |
| H-03 | Media (diferida) | #20 | Confirma O-01: el frontend de Ventas llama a `/api/ventas/*` (inexistente en backend) y depende de `VITE_AUTH_MOCK`. No afecta al resto de módulos ni rompe compilación. | `frontend/src/features/ventas/api/pedidosApi.js:211-293`; `npm run build` OK. | Mantener diferido por decisión del equipo hasta cerrar Hito 2; migrar `pedidosApi.js` a `/api/v1/sales/` al consolidar. |
| H-04 | Baja | #23 | Confirma O-09: `settings.py` no configura `CACHES`, por lo que `LoginAttemptService` usa `LocMemCache` (por proceso, se pierde al reiniciar). | `backend/config/settings.py` (sin `CACHES`); `docs/autenticacion-y-sesiones.md:34,45`. | Configurar caché compartida (ej. Redis) en producción si se despliega con múltiples workers. |
| H-05 | Baja | #18, #24, #25 | Confirma O-06 y desactualización menor en docs históricos: `docs/Logica_Autenticacion.md` menciona `TokenObtainPairView` (reemplazado por `LoginView` en #23); docs de #18 indican PostgreSQL bloqueado; prefijos `15-*` y `18-*` duplicados; 12 archivos en `docs/*.md` sin indexar en `00-indice-del-sistema.md`. | `docs/Logica_Autenticacion.md:401`; verificación de `docs/*.md` contra `docs/00-indice-del-sistema.md`. | Conservar docs de #18/#25 como registro histórico con nota aclaratoria y añadir documentos vigentes al índice. |
| H-06 | Baja | #21 | `GET /api/v1/inventory/alertas-stock/` devuelve un arreglo JSON (`list`) en lugar del sobre paginado `{count, next, previous, results}`, porque `AlertaStockViewSet` hereda de `viewsets.ViewSet`. | Smoke test HTTP: `200 | type=list` frente a los demás endpoints de `inventory` y `core` que sí paginan. | Documentar el formato de lista directa en el contrato de API o paginar si crece el volumen de alertas. |

Severidades: **Alta** (rompe funcionalidad o seguridad), **Media** (inconsistencia o deuda que bloquea integración), **Baja** (documentación, estilo o mejora).

### Observaciones preliminares descartadas o resueltas

- **O-03 (PR #19 cerrado):** Verificado sin pérdida; sus 49 archivos están cubiertos en `HEAD` (salvo los 3 de O-04). Veredicto de #19: **Descartado (cubierto por #21)**.
- **O-04 (3 archivos faltantes de #21):** Verificado en `fd22cb3`; `catalog/` conserva los 8 ViewSets y añade `462` líneas de pruebas en `backend/apps/catalog/tests/test_api.py`.
- **O-05 (pruebas de `core` sin correr):** Resuelta; `core`, `inventory` y `catalog` pasan con PostgreSQL local (`242 passed`).
- **O-08 (migración `0005` en Neon):** Resuelta; `showmigrations inventory` muestra `[X]` de `0001` a `0005` tanto en local como en Neon (`DATABASE_URL_UNPOOLED`).

---

## 8. Criterios de cierre

La auditoría se considera cerrada cuando:

- [x] Los seis merge commits de los PR integrados son ancestros de `develop`.
- [x] No hay archivos de esos PR desaparecidos sin justificación documentada.
- [x] `check`, `makemigrations --check`, `flake8` y `pytest` están verdes.
- [x] `npm run lint` y `npm run build` están verdes.
- [x] Todos los endpoints de los smoke tests responden lo esperado.
- [x] Los PR #19 y #22 tienen veredicto explícito (**#19 descartado**, cubierto por #21; **#22 listo para integrar**, sin conflictos y con 410 tests verdes en simulación).
- [x] La documentación auditada coincide con el código o queda registrada su corrección (ver H-05).
- [x] Los hallazgos de severidad Alta y Media tienen acción asignada (0 Alta; H-01, H-02 y H-03 Media con acción asignada).

---

## 9. Referencias

- [00 Índice del sistema](../00-indice-del-sistema.md)
- [12 Estado del código vs especificación](../12-estado-del-codigo-vs-especificacion.md)
- [15 Normas de pruebas](../15-normas-de-pruebas.md)
- [15 Verificación de conflictos de PR](../15-verificacion-de-conflictos-pr.md)
- [18 Reconciliación de integración de `feature-jorge`](../18-reconciliacion-integracion-feature-jorge.md)
- [19 Integración local del backend del PR 14](../19-integracion-backend-pr-14.md)
- [21 Guía de consumo de APIs](../21-guia-consumo-apis-frontend-y-bruno.md)
- [Autenticación y sesiones](../autenticacion-y-sesiones.md)
- [Registro de integración y validación de pruebas](../registro-integracion-rama-y-validacion-pruebas.md)
- [Auditoría de inventario frontend-backend](inventario-frontend-backend.md)
