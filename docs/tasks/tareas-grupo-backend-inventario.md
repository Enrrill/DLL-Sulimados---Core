---
status: borrador
type: documento
tags:
  - backend
  - inventario
  - tareas
  - ramas
  - api
created: 2026-11-28
version: 0.1
---

# DLL Sublimados — Asignación de Tareas y Flujos del Grupo Backend (Inventario)

Documento operativo para la distribución del trabajo del **Grupo Backend** sobre el módulo `inventory` (RF-16 a RF-24) más las lecturas de `catalog` (RF-17), diseñado para permitir el desarrollo en paralelo de los 4 integrantes sin conflictos de Git ni colisiones en el código.

**Estado de partida:** la capa de base de datos está terminada ([12 Estado del código vs especificación](../12-estado-del-codigo-vs-especificacion.md)): modelos, migraciones, constraints y seeders en Neon listos. **No se tocan `models.py`, `admin.py` ni migraciones.** Faltan `services.py` (capa de servicios), `permissions.py`, serializers, views, endpoints `/api/v1/` y las pruebas.

---

## 👥 Resumen de Integrantes, Dominios y Ramas

| Integrante | Dominio / Requerimientos | Rama Git Asignada | Dueño exclusivo de |
| :--- | :--- | :--- | :--- |
| **Enrrill (Yo)** | Coordinación, seguridad y consulta de stock (RF-16, RF-17) + lecturas de `catalog` | `feature/api-inventory-stock-enrrill` | `permissions.py`, `services/__init__.py`, `services/movimientos.py`, `services/stock.py`, `urls.py`, `serializers/stock.py`, `serializers/catalogo.py`, `views_stock.py`, `tests/test_stock.py`, `tests/test_catalogo.py` |
| **Gaby** | Lotes, consumo por medición y estados (RF-18, RF-19, RF-20, RF-22) | `feature/api-inventory-lotes-gaby` | `services/lote.py`, `serializers/lote.py`, `views_lote.py`, `tests/test_lote.py` |
| **Luis** | Transferencias entre locales (RF-21) | `feature/api-inventory-transferencias-luis` | `services/transferencia.py`, `serializers/transferencia.py`, `views_transferencia.py`, `tests/test_transferencia.py` |
| **Pablo** | Valorización y alertas de niveles mínimos (RF-23, RF-24) | `feature/api-inventory-valorizacion-pablo` | `services/valorizacion.py`, `serializers/valorizacion.py`, `views_valorizacion.py`, `tests/test_valorizacion.py` |

> Las 4 ramas **ya están creadas** desde `upstream/develop` y publicadas en `origin`. El Hito 0 vive en `feature/api-inventory-stock-enrrill`; los demás lo incorporan a su rama antes de arrancar su Hito 1. Al final, el **feature de resumen** hacia `develop` del repo original (`upstream`) concentra todas las tareas.

---

## 📂 Estructura de Paquetes (por dominio, cero colisiones)

Los archivos únicos (`services.py`, `serializers.py`, `views.py`, `tests.py`) se convierten en **paquetes con un archivo por dominio** para que 4 personas trabajen en paralelo:

```text
backend/apps/inventory/
├── services/
│   ├── __init__.py        # Enrrill — fachada: re-exporta todas las funciones públicas
│   ├── movimientos.py     # Enrrill — registrar_movimiento, entrada_a_stock, salida_de_stock
│   ├── stock.py           # Enrrill — consultas con scope multi-local (RF-16, RF-17)
│   ├── lote.py            # Gaby    — lotes, consumo, desperdicio, estados (RF-18..20, 22)
│   ├── transferencia.py   # Luis    — ciclo de vida de la guía (RF-21)
│   └── valorizacion.py    # Pablo   — promedio ponderado y alertas (RF-23, RF-24)
├── serializers/
│   ├── __init__.py        # Enrrill
│   ├── stock.py           # Enrrill
│   ├── catalogo.py        # Enrrill — solo lectura de catalog (RF-17)
│   ├── lote.py            # Gaby
│   ├── transferencia.py   # Luis
│   └── valorizacion.py    # Pablo
├── views_stock.py         # Enrrill
├── views_lote.py          # Gaby
├── views_transferencia.py # Luis
├── views_valorizacion.py  # Pablo
├── permissions.py         # Enrrill — matriz RBAC inventory.*
├── urls.py                # Enrrill — registro final de todas las rutas (Router DRF)
└── tests/
    ├── __init__.py
    ├── test_modelos.py    # Enrrill — migrado del antiguo tests.py
    ├── test_stock.py      # Enrrill
    ├── test_catalogo.py   # Enrrill
    ├── test_lote.py       # Gaby
    ├── test_transferencia.py  # Luis
    └── test_valorizacion.py   # Pablo
```

---

## 🛡️ Reglas de Oro para Trabajar en Paralelo (Cero Colisiones)

1. **Aislamiento de archivos:** cada integrante trabaja **únicamente** en los archivos de su dominio listados arriba. Nadie edita archivos de otro; los conflictos se resuelven en `develop` con revisión del Grupo de Gestión.
2. **Modelos cerrados:** prohibido modificar `models.py`, `admin.py`, `choices.py` o migraciones. Si un modelo parece insuficiente, se documenta en el PR y lo decide Gestión con el Grupo de Base de Datos.
3. **Lógica de negocio solo en servicios:** serializers y views son delgados (`docs/11` norma 6). Toda función pública lleva docstring con qué hace, qué recibe y qué retorna.
4. **Fachada obligatoria:** los dominios se comunican **solo** vía `inventory.services.<funcion>` (`services/__init__.py`), nunca importándose archivos internos entre dominios:
   ```python
   from backend.apps.inventory.services import (
       entrada_a_stock,       # movimientos.py (Enrrill)
       crear_lote,            # lote.py (Gaby)
       actualizar_costo_promedio,  # valorizacion.py (Pablo)
   )
   ```
5. **Dependencias cruzadas por firma, no por código (Hito 0):** Enrrill define en cada archivo de `services/` las firmas y docstrings de todas las funciones de dominio (stub `NotImplementedError`) más el contrato de endpoints. Nadie empieza su implementación antes de que ese commit entre en `develop`.
6. **Ganchos de integración (ya definidos en Hito 0):**
   - `entrada_a_stock(...)` llama a `valorizacion.actualizar_costo_promedio(...)` (Pablo implementa; Enrrill inserta el gancho).
   - `transferencia.recibir(...)` usa `salida_de_stock()` (Enrrill) y `crear_lote()` (Gaby) vía fachada.
   - Nadie re-implementa `registrar_movimiento()`.
7. **Alcance multi-local (RF-16):** por defecto cada usuario solo **ve y opera** el stock de su `local`; los usuarios con `es_global = True` cambian de local o ven el consolidado. Esta validación vive en `permissions.py` + `stock.py`.
8. **Calidad obligatoria antes de cada PR:**
   ```bash
   python manage.py check
   flake8 backend/
   pytest
   ```
9. **Commits y PR:** Conventional Commits (`feat(inventory): ...`, `docs(tasks): ...`), con título en imperativo y desglose en el cuerpo. Todo se integra hacia `develop` vía Pull Request revisado por el Grupo de Gestión, **previo `git pull origin develop`** ([10 Git flow](../10-git-flow-y-normas-del-equipo.md)).

---

## 📋 Tareas Detalladas por Integrante

---

### 1. Enrrill (Yo)
**Dominio:** Coordinación, seguridad y consulta de stock + lecturas de `catalog`
**Rama:** `feature/api-inventory-stock-enrrill`
**Archivos:** `permissions.py`, `urls.py`, `services/{__init__,movimientos,stock}.py`, `serializers/{stock,catalogo}.py`, `views_stock.py`, `tests/{test_modelos,test_stock,test_catalogo}.py`

#### 🧱 Hito 0 — Preparación de la base (bloqueante, medio día) — ✅ completado (`a461694`)
- [x] Crear los paquetes `services/`, `serializers/` y `tests/` con stubs: firmas + docstrings de las funciones de todos los dominios (`crear_lote`, `consumir_lote`, `despachar`, `recibir`, `actualizar_costo_promedio`, etc.).
- [x] Migrar el `tests.py` actual (145 líneas de modelos) a `tests/test_modelos.py` y eliminar `tests.py`.
- [x] Implementar `permissions.py`: matriz RBAC `inventory.*` en código (`docs/04` §139): `inventory.stock.ver`, `inventory.stock.consolidado`, `inventory.lote.consumir`, `inventory.transferencia.despachar`, `inventory.transferencia.recibir`, `inventory.nivel_minimo.administrar`, `inventory.valorizacion.ver`, `catalog.solo_lectura`.
- [x] Publicar el contrato de endpoints y firmas en el PR para que Gaby, Luis y Pablo arranquen.

#### 📝 RF-16 / RF-17 — Consulta de stock y lecturas de catálogo — ✅ completado (`213a806`)
- [x] `services/movimientos.py`:
  - [x] `registrar_movimiento(tipo, local, cantidad, usuario, referencia, ...)` → crea `MovimientoStock`.
  - [x] `entrada_a_stock(...)` / `salida_de_stock(...)` → actualizan `Stock.cantidad_disponible`/`cantidad_reservada` con validación de scope local. *El gancho a `valorizacion.actualizar_costo_promedio(...)` se conecta en el Hito 2.*
- [x] `services/stock.py`:
  - [x] `listar_stock(usuario, local=None, tipo=None, search=None)` — por defecto solo el local del usuario; `es_global` puede filtrar por cualquier local.
  - [x] `consolidado_global(usuario)` — vista consolidada, solo `es_global` (RF-16).
  - [x] Dos vistas sobre el mismo stock: productos terminados vs materia prima (RF-17, filtro `tipo=material|producto`).
- [x] Endpoints:
  - [x] `GET /api/v1/inventory/stocks/` — filtros `local`, `tipo`, `search` + paginación.
  - [x] `GET /api/v1/inventory/stocks/{id}/`
  - [x] `GET /api/v1/inventory/stocks/consolidado/` — solo `es_global`.
  - [x] `GET /api/v1/inventory/movimientos/` — historial filtrable por fecha, tipo y local.
- [x] Endpoints de **solo lectura de `catalog`** (SAFE_METHODS) para las vistas del RF-17:
  - [x] `GET /api/v1/catalog/{productos,variantes,materiales,categorias,subcategorias,unidades-medida,tallas,servicios}/`
- [x] **Hito 2:** registrar en `urls.py` (Router DRF) los viewsets de Gaby, Luis y Pablo, conectar el gancho `entrada_a_stock` → `valorizacion.actualizar_costo_promedio(...)` y correr la suite completa.

#### 🌱 Tests (`tests/test_stock.py`, `tests/test_catalogo.py`) — ✅ 30 tests
- [x] Scope por usuario: operario de L01 no ve stock de L02; `es_global` ve consolidado.
- [x] Filtros `tipo=material` / `tipo=producto` (las dos vistas del RF-17).
- [x] Entradas y salidas actualizan `Stock` y generan `MovimientoStock`.
- [x] Catálogo: `GET` responde y `POST/PUT/DELETE` devuelve 405/403.

---

### 2. Gaby
**Dominio:** Lotes, consumo por medición y estados híbridos
**Rama:** `feature/api-inventory-lotes-gaby`
**Archivos:** `services/lote.py`, `serializers/lote.py`, `views_lote.py`, `tests/test_lote.py`

#### 📝 Tareas de Servicios y Endpoints — ✅ completado (`2498bbb`, `3baf396`)
> **Nota de revisión:** `estado` y `motivo_desperdicio` en `Lote` (+ `EstadoLote` en `choices.py` y migración `0004`) son trabajo de **Grupo de Base de Datos** (dueña de `inventory`), aprobado como divergencia a la regla de "modelos cerrados". El gancho a `valorizacion.actualizar_costo_promedio(...)` está conectado con tolerancia al stub de Pablo (se omite con `NotImplementedError` hasta el Hito 2).
- [x] **RF-18 — Entradas con trazabilidad por lote:**
  - [x] `crear_lote(material, local, cantidad, costo_unitario, ...)` → crea `Lote` y su entrada vía `entrada_a_stock()` (fachada de Enrrill).
  - [x] `entrada_lote(lote, cantidad, longitud, origen)` — origenes: directa, compra, transferencia, devolución; registra `longitud_inicial`/`longitud_actual` para formatos continuos (rollo/vinil).
- [x] **RF-19 — Consumo por medición:**
  - [x] `consumir_lote(lote, cantidad, usuario, referencia)` — descuenta longitud en lotes continuos y unidades en lotes contables; valida cantidad suficiente; lote con `fecha_vencimiento` vencido no es consumible (estado descartable automático).
  - [x] Genera salida de stock y `MovimientoStock` vía fachada.
- [x] **RF-20 — Desperdicio:** `marcar_desperdicio(lote, motivo)` — sobrante por debajo del mínimo aprovechable consolida su estado.
- [x] **RF-22 — Estados híbridos por lote:** `cambiar_estado_lote(lote, estado)` con los valores de `choices.py` (consignado, en tránsito, reservado para orden, dañado, vencido).
- [x] **Gancho RF-23:** al entrada de material llamar `valorizacion.actualizar_costo_promedio(...)` vía fachada (firma definida en Hito 0).
- [x] Endpoints (`views_lote.py`; el registro en `urls.py` es del Hito 2 — Enrrill):
  - [x] `GET/POST /api/v1/inventory/lotes/` — filtros por local, material, estado, vencimiento.
  - [x] `GET /api/v1/inventory/lotes/{id}/`
  - [x] `POST /api/v1/inventory/lotes/{id}/entrada/`
  - [x] `POST /api/v1/inventory/lotes/{id}/consumo/`
  - [x] `POST /api/v1/inventory/lotes/{id}/marcar-desperdicio/`
  - [x] `PATCH /api/v1/inventory/lotes/{id}/estado/`

#### 🌱 Tests (`tests/test_lote.py`) — ✅ 22 tests (`5cdfa2c`)
- [x] Consumo en lote continuo descuenta `longitud_actual`; en lote contable descuenta unidades.
- [x] Consumo mayor a la cantidad disponible → error.
- [x] Lote vencido no permite consumo y queda marcado descartable.
- [x] Desperdicio consolida el estado y registra el motivo.
- [x] Entrada de material alimenta la valorización (mock del gancho).
- [x] Alcance multi-local, filtros de estado/vencimiento y desperdicio irreversible.

---

### 3. Luis
**Dominio:** Transferencias entre locales (RF-21)
**Rama:** `feature/api-inventory-transferencias-luis`
**Archivos:** `services/transferencia.py`, `serializers/transferencia.py`, `views_transferencia.py`, `tests/test_transferencia.py`

#### 📝 Tareas de Servicios y Endpoints
- [x] `crear_guia(usuario, local_origen, local_destino, lineas)` → estado `BORRADOR`, código de seguimiento único (`codigo_guia`).
- [x] `despachar(guia)` → `EN_TRANSITO`: genera **salidas** en el local origen vía `salida_de_stock()` (fachada de Enrrill); referencia = código de guía en cada movimiento.
- [x] `recibir(guia, cantidades_verificadas)` → `RECIBIDA`: genera **entradas** en el local destino; para materiales continuos **crea el lote nuevo** en destino vía `crear_lote()` (fachada de Gaby); admite recepción parcial.
- [x] `rechazar(guia, motivo)` → `RECHAZADA`: reversa de las salidas y retorno del stock al origen.
- [x] Validación de roles y scope: solo el local origen despacha, solo el destino recibe; `es_global` opera ambos (RF-16).
- [x] Endpoints:
  - [x] `GET/POST /api/v1/inventory/guias-transferencia/` — filtros por estado, local origen/destino, rango de fechas.
  - [x] `GET /api/v1/inventory/guias-transferencia/{id}/`
  - [x] `GET /api/v1/inventory/guias-transferencia/{id}/lineas/` — *implementado como líneas anidadas en el detalle `{id}/` (vía `lineas` en el serializer).*
  - [x] `POST /api/v1/inventory/guias-transferencia/{id}/despachar/`
  - [x] `POST /api/v1/inventory/guias-transferencia/{id}/recibir/`
  - [x] `POST /api/v1/inventory/guias-transferencia/{id}/rechazar/`

#### 🌱 Tests (`tests/test_transferencia.py`) — ✅ 58 tests
- [x] Ciclo completo `BORRADOR → EN_TRANSITO → RECIBIDA` afectando stock en **ambos** lados.
- [x] Rechazo revierte las salidas del origen.
- [x] El local destino no puede despachar (y viceversa) salvo `es_global`.
- [x] Recepción de material continuo crea el lote en el destino.

---

### 4. Pablo
**Dominio:** Valorización y alertas de niveles mínimos (RF-23, RF-24)
**Rama:** `feature/api-inventory-valorizacion-pablo`
**Archivos:** `services/valorizacion.py`, `serializers/valorizacion.py`, `views_valorizacion.py`, `tests/test_valorizacion.py`

#### 📝 Tareas de Servicios y Endpoints — ✅ completado
- [x] **RF-23 — Valorización por promedio ponderado (FIFO-consistente):**
  - [x] `actualizar_costo_promedio(material, local, cantidad_entrante, costo_unitario)` — recalcula el promedio ponderado y lo guarda en el `costo_unitario` de los lotes activos del material en el local (en USD; VES se convierte con la tasa vigente). Se invoca **después** de sumar la entrada al stock, como ya hace `lote.py`.
  - [x] `valorizacion_actual(material=None, local=None)` — costo total de inventario por material/local, base para costos de producción y precios.
- [x] **RF-24 — Niveles mínimos y alertas:**
  - [x] `verificar_niveles_minimos(local=None)` — compara `Stock` contra `NivelMinimo` (los niveles por producto suman sus variantes) y, sin filtro de local, el total contra `Material.stock_minimo_global`.
  - [x] CRUD de `NivelMinimo` con validación de scope local (`crear_nivel_minimo`, `actualizar_nivel_minimo`, `eliminar_nivel_minimo` con baja lógica).
- [x] Exponer ambas funciones por la fachada `inventory.services.*` (ya exportadas desde el Hito 0).
- [x] Endpoints (viewsets en `views_valorizacion.py`; su registro en `urls.py` queda para el Hito 2):
  - [x] `GET/POST /api/v1/inventory/niveles-minimos/` — filtros por local y material. → `NivelMinimoViewSet`
  - [x] `PATCH/DELETE /api/v1/inventory/niveles-minimos/{id}/`
  - [x] `GET /api/v1/inventory/alertas-stock/` — materiales y productos bajo mínimo por local. → `AlertaStockViewSet`
  - [x] `GET /api/v1/inventory/valorizacion/` — costo promedio y total por material/local. → `ValorizacionViewSet`

#### 🌱 Tests (`tests/test_valorizacion.py`) — ✅ 22 tests
- [x] Entradas escalonadas a distintos costos producen el promedio ponderado correcto.
- [x] `valorizacion_actual` consolida por material y por local.
- [x] Stock bajo `NivelMinimo` genera alerta; por encima, no.
- [x] Usuario de L01 no administra niveles mínimos de L02.

---

## 📜 Contrato del Hito 0 (fijado en `feature/api-inventory-stock-enrrill`)

> Commit `a461694`. Las firmas viven en los **docstrings** de `backend/apps/inventory/services/`. Nadie cambia una firma sin avisar al grupo; si necesitas otro parámetro, se comenta en el PR antes de implementar.

### Firmas públicas (fachada `backend.apps.inventory.services`)

| Módulo | Funciones exportadas | Estado |
| :--- | :--- | :--- |
| `movimientos.py` (Enrrill) | `registrar_movimiento(tipo, local, cantidad, referencia="", usuario=None)`, `entrada_a_stock(local, cantidad, *, material=None, variante=None, referencia="", usuario=None)`, `salida_de_stock(...)` (mismos kwarg) | ✅ **implementado** — usarlo para todo saldo |
| `stock.py` (Enrrill) | `listar_stock(usuario, *, local=None, tipo=None, search=None)`, `obtener_stock(usuario, stock_id)`, `consolidado_global(usuario)` | ✅ **implementado** (`213a806`) |
| `lote.py` (Gaby) | `listar_lotes(usuario, *, local=None, material=None, estado=None)`, `crear_lote(*, material, local, numero_lote, cantidad, costo_unitario, moneda="USD", fecha_vencimiento=None, origen="DIRECTA", usuario=None)`, `entrada_lote(lote, *, cantidad, referencia="", origen="DIRECTA", usuario=None)`, `consumir_lote(lote, *, cantidad, usuario=None, referencia="")`, `marcar_desperdicio(lote, *, motivo, usuario=None)`, `cambiar_estado_lote(lote, *, estado, usuario=None)` | stub (Hito 1) |
| `transferencia.py` (Luis) | `listar_guias(usuario, *, estado=None, local=None, fecha_desde=None, fecha_hasta=None)`, `crear_guia(*, local_origen, local_destino, lineas, usuario=None)`, `despachar(guia, *, usuario=None)`, `recibir(guia, *, cantidades=None, usuario=None)`, `rechazar(guia, *, motivo, usuario=None)` | stub (Hito 1) |
| `valorizacion.py` (Pablo) | `actualizar_costo_promedio(*, material, local, cantidad_entrante, costo_unitario, moneda="USD")`, `valorizacion_actual(*, material=None, local=None)`, `listar_niveles_minimos(usuario, *, local=None)`, `verificar_niveles_minimos(*, local=None)` | stub (Hito 1) |

### Permisos (`permissions.py`)

- Códigos en clase `PermisoInventario` (`inventory.stock.ver`, `inventory.lote.consumir`, `inventory.transferencia.despachar`, `inventory.valorizacion.ver`, `inventory.nivel_minimo.administrar`, `catalog.solo_lectura`, …).
- Matriz rol → permisos: `MATRIZ_PERMISOS` (admin/gerente: todos; operario: operación de lotes y transferencias; vendedor: solo lectura).
- Alcance RF-16: `acceso_local_permitido(usuario, local)` y `locales_operables(usuario)`; en DRF, `TienePermisoInventario` con `permiso_requerido = PermisoInventario.X` en el viewset.

### Rutas y toques compartidos

- Prefijo global de inventory: **`/api/v1/inventory/`** (`backend/config/urls.py` ya lo incluye). El `urls.py` de inventory (Router DRF) lo registra Enrrill en el **Hito 2**, con los viewsets de los 4 dominios.
- Los endpoints de catálogo (**`/api/v1/catalog/`**) salen de `backend/apps/catalog/urls.py`: para no pisarse la app, **solo Enrrill toca ese archivo** y registra ahí los viewsets de lectura definidos en `inventory/serializers/catalogo.py` + `views_stock.py`.

### Verificación local (sin tocar Neon)

```bash
source venv/bin/activate
python manage.py check
flake8 backend/
# pytest contra la BD local dll_sublimados.
# IMPORTANTE: DATABASE_URL= (vacío) anula la URL de Neon de .env;
# sin él, settings.py la cargará y los tests correrían en Neon.
DATABASE_URL= DB_ENGINE=django.db.backends.postgresql DB_NAME=dll_sublimados \
DB_USER=enrrill DB_HOST=localhost DB_PORT=5432 pytest backend -q
```

> El atajo `DB_ENGINE=sqlite3` no sirve: las migraciones ejecutan `CREATE SCHEMA` y SQLite lo rechaza.

Estado actual: **95 passed**, `flake8` limpio (Hito 0 + Hito 1 de Enrrill).

---

## 🚀 Secuencia de Trabajo (Hitos)

```mermaid
flowchart LR
    H0["Hito 0<br/>Enrrill: paquetes + firmas<br/>permissions + contrato"] --> H1["Hito 1<br/>4 ramas en paralelo<br/>servicios + views + tests"]
    H1 --> H2["Hito 2<br/>Enrrill: urls.py,<br/>ganchos de integración,<br/>suite verde"]
    H2 --> H3["Hito 3<br/>Feature de resumen<br/>→ upstream/develop"]
```

1. **Hito 0 (Enrrill, bloqueante):** estructura de paquetes, firmas, `permissions.py` y contrato de endpoints → commit `a461694` en `feature/api-inventory-stock-enrrill` → **Gaby, Luis y Pablo incorporan esos cambios a su rama antes de arrancar su Hito 1**.
2. **Hito 1 (paralelo):** cada integrante implementa su dominio completo (services → serializers → views → tests) sin salir de sus archivos.
3. **Hito 2 (Enrrill):** registra los viewsets de los 4 dominios en `urls.py`, conecta los ganchos (`entrada_a_stock` → valorización; `despachar/recibir` → movimientos) y deja `pytest` en verde.
4. **Hito 3:** se arma el **feature de resumen** con la descripción completa de todas las tareas y el estado de cada integrante, y se envía a `develop` del repositorio original (`upstream`) para revisión del Grupo de Gestión.

---

## 🌿 Flujo de Trabajo Git Paso a Paso para Cada Integrante

> **Acuerdo de equipo:** en este fork **no se trabaja sobre `develop`**. Las 4 ramas ya existen (creadas desde `upstream/develop`) y están publicadas en `origin`. Al final del trabajo se arma un **feature de resumen** con la descripción completa de todas las tareas, que es el que se envía a `develop` del repositorio original (`upstream`).

### 1. Ubicarse en su rama asignada

```bash
# Ejemplos:
git checkout feature/api-inventory-stock-enrrill          # Enrrill
git checkout feature/api-inventory-lotes-gaby            # Gaby
git checkout feature/api-inventory-transferencias-luis   # Luis
git checkout feature/api-inventory-valorizacion-pablo    # Pablo

# Actualizar su rama si otra persona subió cambios (p. ej. la base del Hito 0):
git pull origin feature/api-inventory-stock-enrrill
```

> El Hito 0 (`a461694`) está en `feature/api-inventory-stock-enrrill`; Gaby, Luis y Pablo deben traer esos cambios a su rama (`git merge feature/api-inventory-stock-enrrill` o rebase) **antes** de empezar su Hito 1, para recibir los paquetes, las firmas y `permissions.py`.

### 2. Implementar y verificar calidad

```bash
python manage.py check
flake8 backend/
# pytest contra la BD local; DATABASE_URL= vacío anula la URL de Neon de .env
DATABASE_URL= DB_ENGINE=django.db.backends.postgresql DB_NAME=dll_sublimados \
DB_USER=enrrill DB_HOST=localhost DB_PORT=5432 pytest backend -q
```

### 3. Guardar cambios (Conventional Commits)

```bash
git add backend/apps/inventory/
git commit -m "feat(inventory): agrega servicios y endpoints de stock" -m "- implementa listado con scope multi-local por usuario" -m "- agrega tests de consolidado y filtros de catalogo"
git push origin feature/api-inventory-stock-enrrill
```

### 4. Revisión

- Cada rama se revisa dentro del fork y el conjunto se integra al final en el **feature de resumen** hacia `upstream/develop`, a cargo del Grupo de Gestión ([10 Git flow](../10-git-flow-y-normas-del-equipo.md)).

---

## Referencias

- [03 Requerimientos del sistema](../03-requerimientos-del-sistema.md) — RF-16 a RF-24.
- [04 Arquitectura del monolito modular](../04-arquitectura-del-monolito-modular.md) — capa de servicios y `permissions.py`.
- [10 Git flow y normas del equipo](../10-git-flow-y-normas-del-equipo.md) — ramas y PR.
- [11 Normas de código y POO](../11-normas-de-codigo-y-poo.md) — docstrings, PEP 8, lógica en servicios.
- [12 Estado del código vs especificación](../12-estado-del-codigo-vs-especificacion.md) — la capa BD está terminada.
- [14 Convenciones de commits](../14-convenciones-de-commits.md).
- [Tareas del Grupo de Base de Datos](tareas-grupo-base-de-datos.md) — plantilla de la que parte este documento.
