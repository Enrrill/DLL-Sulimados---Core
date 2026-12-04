---
status: parcial
type: documento
tags:
  - backend
  - autenticacion
  - permisos
  - integracion
  - pull-request
created: 2026-12-03
version: 1.0
---

# 19 Integración local del backend del PR 14

Registro de la incorporación del código del [PR 14](https://github.com/Marcelo3246/Sublimaciones/pull/14) a la rama local `feature-jorge`, los ajustes posteriores y las validaciones ejecutadas.

## Alcance

El PR 14 implementa autenticación mediante JWT y autorización por rol y alcance local en el backend. Aunque el título habla de sesiones, el mecanismo configurado en Django REST Framework es `JWTAuthentication`, con access tokens y refresh tokens rotativos/revocables; no es una sesión de navegador basada en cookies.

La integración se hizo en el worktree local de `feature-jorge`. No se publicó la rama ni se modificó el estado remoto del PR.

## Actualización de la rama del PR 14

Antes de integrar, se comprobó el estado de la rama del PR frente a su base:

| Dato | Resultado |
| --- | --- |
| PR | #14, “Backend: Implementar sesiones de usuario y controlar acceso a las vistas protegidas” |
| Rama fuente | `feature_Sebastian` |
| Rama base | `develop` |
| Commit de `develop` usado como base | `d999233` |
| Commit fuente del PR | `29eb9a9` |
| Último cambio de la rama fuente | Merge de `upstream/develop` |

El SHA de la base del PR coincidía con el último SHA consultado de `develop`; por tanto, la rama no estaba atrasada respecto a su base en esa verificación.

## Integración en `feature-jorge`

Se obtuvo la referencia del PR mediante `refs/pull/14/head` y se previsualizó la combinación con `git merge-tree`. La previsualización no encontró conflictos textuales. Después se ejecutó:

```powershell
git merge --no-ff --no-edit origin/pr-14
```

Resultado:

| Dato | Resultado |
| --- | --- |
| Rama destino | `feature-jorge` |
| Commit anterior | `89438a0` |
| Commit de merge local | `a45e99c` |
| Conflictos durante el merge | Ninguno |
| Publicación en el remoto | No realizada |

La incorporación tomó todos los cambios contenidos en la referencia del PR. No se reordenaron los commits de origen.

## Organización funcional del backend

El flujo queda organizado por capas:

1. **Configuración** — [settings.py](../backend/config/settings.py) configura JWT, autenticación predeterminada, rotación y blacklist de refresh tokens, además de opciones de seguridad.
2. **Autenticación** — [urls.py](../backend/config/urls.py) registra los endpoints para obtener, renovar y revocar tokens.
3. **Rutas del núcleo** — [core/urls.py](../backend/apps/core/urls.py) conecta los endpoints de locales, usuarios y perfil.
4. **Vistas** — [views.py](../backend/apps/core/views.py) aplica permisos según la acción y filtra locales por el alcance del usuario.
5. **Permisos** — [permissions.py](../backend/apps/core/permissions.py) centraliza las comprobaciones de usuario activo, rol y acceso a locales.
6. **Serialización y pruebas** — [serializers.py](../backend/apps/core/serializers.py) define los datos expuestos; [tests.py](../backend/apps/core/tests.py) cubre el flujo JWT y los permisos.

En particular, los cambios incluyen autenticación de usuarios activos, restricciones para administradores y gerentes, límites de acceso a locales y revocación del refresh token al cerrar sesión.

## Ajuste posterior a la integración

Al combinar las ramas, `POST /api/v1/auth/token/logout/` quedó registrado dos veces en `backend/config/urls.py`: la rama destino ya tenía esa ruta y el PR 14 la añadió junto a los otros endpoints JWT. Se eliminó la declaración redundante y se mantuvo una única ruta de logout junto a las rutas de obtención y renovación de tokens.

También se incluyó la eliminación de `backend/apps/core/explicaciones3.md` para
retirar una nota de trabajo anterior. Esa nota documentaba una ejecución
histórica de 12 pruebas con SQLite y las migraciones deshabilitadas; el resultado
se conserva aquí como antecedente, no como sustituto de la validación con
PostgreSQL.

## Archivos incorporados por el PR

El PR modifica diez archivos:

- Backend: `.env.example`, `backend/apps/core/permissions.py`, `backend/apps/core/serializers.py`, `backend/apps/core/tests.py`, `backend/apps/core/urls.py`, `backend/apps/core/views.py`, `backend/config/settings.py` y `backend/config/urls.py`.
- Documentación: `docs/03-requerimientos-del-sistema.md`.
- Frontend: `frontend/src/services/auth.js` recibió un ajuste de comentario que describe el endpoint de logout; no se modificó el comportamiento del frontend.

La configuración y la lógica funcional integradas corresponden al backend. Los cambios de documentación y el comentario del frontend forman parte del contenido original del PR.

## Validaciones

| Validación | Resultado |
| --- | --- |
| `python manage.py check` | Aprobada, sin problemas detectados |
| `python -m compileall -q backend/apps/core backend/config` | Aprobada |
| Comprobación de la ruta de logout | Una sola ruta registrada |
| `git diff --check` | Sin errores de whitespace |
| Ejecución histórica descrita en `explicaciones3.md` | 12 pruebas aprobadas con SQLite y migraciones deshabilitadas; no valida las migraciones PostgreSQL |
| Ejecución actual de `python manage.py test backend.apps.core` | No completada: SQLite falla al ejecutar `CREATE SCHEMA` |
| PostgreSQL local | No disponible en `localhost:5432` |

Las pruebas con SQLite y migraciones normales fallaron al ejecutar
`CREATE SCHEMA`, una operación específica de PostgreSQL usada por el proyecto.
La ejecución histórica omitió las migraciones; por tanto, no valida el esquema
de la base de datos. Las pruebas funcionales deben repetirse con PostgreSQL
antes de considerar la integración completamente verificada.

## Estado actual y conclusión

El código del PR 14 está fusionado localmente con `feature-jorge` y el flujo de autenticación/permisos queda conectado en la estructura del backend. La combinación no tuvo conflictos textuales y la configuración pasa el chequeo de Django. Sin embargo, la integración aún no está completamente validada en ejecución porque falta correr las pruebas con PostgreSQL.

Al registrar el merge, este estaba solo en el repositorio local y no se había
hecho push. La rama `feature-jorge` ya tiene abierto el PR #18 hacia `develop`;
la actualización debe continuar en ese PR, no en un PR duplicado.

## Referencias

- [17 Actualización de `feature-jorge` con `develop`](17-actualizacion-feature-jorge-con-develop.md)
- [18 Reconciliación de integración y autenticación de `feature-jorge`](18-reconciliacion-integracion-feature-jorge.md)
- [Lógica de autenticación](Logica_Autenticacion.md)
- [Pruebas del flujo de login, tokens y permisos](pruebas-flujo-login-tokens-permisos.md)
