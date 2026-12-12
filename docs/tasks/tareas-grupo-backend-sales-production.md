---
status: vigente
type: documento
tags:
  - backend
  - ventas
  - produccion
  - tareas
  - ramas
  - api
created: 2026-12-08
version: 1.0
---

# DLL Sublimados — Asignación de Tareas del Grupo Backend (`sales` y `production`)

Documento operativo para la distribución del trabajo **Backend** sobre los módulos **`sales`** (RF-36 a RF-43) y **`production`** (RF-30 a RF-35), diseñado para permitir el desarrollo en paralelo de los 4 integrantes (**Enrrill, Gaby, Luis y Pablo**) sin conflictos de Git ni colisiones en el código.

> **Alcance:** este documento cubre únicamente la capa **Backend** (`/api/v1/sales/` y `/api/v1/production/`). El plan de **Frontend** (`ventas` y `produccion`) se definirá en un documento aparte tras consolidar la API.

**Estado de partida:** la capa de base de datos está terminada y migrada en Neon ([12 Estado del código vs especificación](../12-estado-del-codigo-vs-especificacion.md)). **No se modifican `models.py`, `choices.py`, `admin.py` ni migraciones.** Faltan `permissions.py`, la capa `services/`, `serializers/`, los viewsets, `urls.py` y las pruebas de servicios/endpoints.

---

## 👥 Resumen de Integrantes, Dominios y Ramas

| Integrante | Módulo / Dominio | Requerimientos | Complejidad | Rama Git Asignada | Dueño exclusivo de |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Enrrill (Yo)** | **Coordinación (`sales` + `production`) + `sales` Core:** `PedidoVenta`, `LineaPedido`, `Factura`, máquina de estados, `pricing`, stock y anulación | RF-37 a RF-41, RF-43 | **Muy Alta** | `feature/api-sales-pedidos-enrrill` | `sales/{permissions.py,urls.py,services/{__init__,pedido,factura}.py,serializers/{__init__,pedido,factura}.py,views_pedido.py,views_factura.py,tests/{__init__,test_modelos,test_pedido,test_factura}.py}` + base Hito 0 / Hito 2 de `production` |
| **Gaby** | **`production` Core:** `OrdenProduccion`, ruta multi-local `PasoProduccion`, `ConsumoMaterial` (uso/desperdicio), cierre con costeo y entrada a stock | RF-30 a RF-32, RF-34, RF-35 | **Muy Alta** | `feature/api-production-ordenes-gaby` | `production/{services/{orden,paso,consumo}.py,serializers/{orden,paso,consumo}.py,views_orden.py,views_paso.py,views_consumo.py,tests/{test_orden,test_paso,test_consumo}.py}` |
| **Luis** | **`sales` Clientes y Cobros:** `Cliente` + historial de pedidos, `Cobro` multi-moneda `USD`/`VES` con `TasaCambio` y saldo | RF-36, RF-42 | **Media** | `feature/api-sales-clientes-cobros-luis` | `sales/{services/{cliente,cobro}.py,serializers/{cliente,cobro}.py,views_cliente.py,views_cobro.py,tests/{test_cliente,test_cobro}.py}` |
| **Pablo** | **`production` Máquinas y Operaciones:** `Maquina` + `OperacionMaquina`, acumulación de horas operativas y resumen para cierre | RF-33 | **Media** | `feature/api-production-maquinas-pablo` | `production/{services/{maquina,operacion}.py,serializers/{maquina,operacion}.py,views_maquina.py,views_operacion.py,tests/{test_maquina,test_operacion}.py}` |

> Las 4 ramas nacen desde `develop` y se publican en `origin`. El **Hito 0** de ambos módulos vive en `feature/api-sales-pedidos-enrrill`; **Gaby, Luis y Pablo** incorporan esa rama en la suya antes de empezar su Hito 1. Al final (Hito 3), se consolidan las ramas de resumen hacia `upstream/develop`.

---

## 📂 Estructura de Paquetes (por dominio, cero colisiones)

Los archivos únicos (`serializers.py`, `views.py`, `tests.py`) se reemplazan por **paquetes modulares** para que las 4 personas trabajen en paralelo sin tocar archivos ajenos:

```text
backend/apps/sales/
├── permissions.py            # Enrrill — matriz RBAC sales.* + alcance multi-local
├── urls.py                   # Enrrill — Router DRF final en Hito 2
├── services/
│   ├── __init__.py           # Enrrill — fachada pública de sales.services
│   ├── pedido.py             # Enrrill — cotización, máquina de estados, pricing, anulación
│   ├── factura.py            # Enrrill — correlativo, descuento de stock, nota entrega/anul.
│   ├── cliente.py            # Luis    — CRUD clientes e historial por local
│   └── cobro.py              # Luis    — cobros multi-moneda USD/VES y cálculo de saldo
├── serializers/
│   ├── __init__.py           # Enrrill
│   ├── pedido.py             # Enrrill
│   ├── factura.py            # Enrrill
│   ├── cliente.py            # Luis
│   └── cobro.py              # Luis
├── views_pedido.py           # Enrrill
├── views_factura.py          # Enrrill
├── views_cliente.py          # Luis
├── views_cobro.py            # Luis
└── tests/
    ├── __init__.py           # Enrrill
    ├── test_modelos.py       # Enrrill — migrado del antiguo tests.py
    ├── test_pedido.py        # Enrrill
    ├── test_factura.py       # Enrrill
    ├── test_cliente.py       # Luis
    └── test_cobro.py         # Luis

backend/apps/production/
├── permissions.py            # Enrrill — matriz RBAC production.* + alcance multi-local
├── urls.py                   # Enrrill — Router DRF final en Hito 2
├── services/
│   ├── __init__.py           # Enrrill — fachada pública de production.services
│   ├── orden.py              # Gaby    — creación, estados, cierre con costeo y stock
│   ├── paso.py               # Gaby    — ruta multi-local encadenada y transiciones
│   ├── consumo.py            # Gaby    — consumo por medición y desperdicio (lote/stock)
│   ├── maquina.py            # Pablo   — catálogo de máquinas por local y estado operativo
│   └── operacion.py          # Pablo   — registro de operaciones y horas operativas
├── serializers/
│   ├── __init__.py           # Enrrill
│   ├── orden.py              # Gaby
│   ├── paso.py               # Gaby
│   ├── consumo.py            # Gaby
│   ├── maquina.py            # Pablo
│   └── operacion.py          # Pablo
├── views_orden.py            # Gaby
├── views_paso.py             # Gaby
├── views_consumo.py          # Gaby
├── views_maquina.py          # Pablo
├── views_operacion.py        # Pablo
└── tests/
    ├── __init__.py           # Enrrill
    ├── test_modelos.py       # Enrrill — migrado del antiguo tests.py
    ├── test_orden.py         # Gaby
    ├── test_paso.py          # Gaby
    ├── test_consumo.py       # Gaby
    ├── test_maquina.py       # Pablo
    └── test_operacion.py     # Pablo
```

---

## 🛡️ Reglas de Oro para Trabajar en Paralelo (Cero Colisiones)

1. **Aislamiento estricto de archivos:** cada integrante edita **únicamente** los archivos asignados a su nombre. Nadie modifica `urls.py`, `permissions.py` ni `services/__init__.py` fuera de los hitos coordinados por Enrrill.
2. **Modelos cerrados:** prohibido modificar `models.py`, `choices.py`, `admin.py` o migraciones. Respeta todos los `CheckConstraint` y `UniqueConstraint` ya definidos en BD.
3. **Lógica de negocio solo en `services/`:** los serializers y viewsets deben mantenerse delgados ([11 Normas de código y POO](../11-normas-de-codigo-y-poo.md)). Toda función pública lleva docstring con qué hace, qué recibe y qué retorna.
4. **Comunicación obligatoria por fachada:** los dominios se llaman **exclusivamente** vía `backend.apps.sales.services` o `backend.apps.production.services`, nunca importando submódulos internos entre dominios ajenos:
   ```python
   from backend.apps.inventory.services import (
       consumir_lote,
       entrada_a_stock,
       marcar_desperdicio,
       salida_de_stock,
   )
   from backend.apps.sales.services import saldo_pedido, marcar_pedido_listo_desde_produccion
   from backend.apps.production.services import total_horas_orden
   ```
5. **Dependencias externas en paralelo:**
   - **`inventory` (`entrada_a_stock`, `salida_de_stock`, `consumir_lote`, `marcar_desperdicio`)** y **`core` (`ContadorCorrelativo`, `TasaCambio.obtener_vigente()`)** ya están disponibles en `develop`.
   - **`pricing`** (Mariannys) y **`audit` / `documents`** (Angel Medina) se conectan mediante funciones adaptadoras desacopladas en `services/` (en pruebas unitarias se prueban con mocks/fallbacks explícitos si aún no entran a `develop`, sin bloquear al equipo).
6. **Alcance multi-local:** todo usuario sin `es_global=True` solo ve y opera registros de su `usuario.local`. Validar siempre usando `acceso_local_permitido(usuario, local)` y `locales_operables(usuario)` de `permissions.py`.
7. **Validación obligatoria antes de cada push / PR:**
   ```bash
   source venv/bin/activate
   python manage.py check
   flake8 backend/ manage.py
   pytest
   ```
   > `pytest` usa `backend.config.settings_test` (PostgreSQL local, nunca Neon). Ver [15 Normas de pruebas](../15-normas-de-pruebas.md).
8. **Conventional Commits:** título imperativo en minúscula sin punto final y desglose en el cuerpo (`feat(sales): ...`, `feat(production): ...`, `docs(tasks): ...`), siguiendo [14 Convenciones de commits](../14-convenciones-de-commits.md).

---

## 📋 Tareas Detalladas por Integrante

---

### 1. Enrrill (Yo)
**Módulos:** Coordinación (`sales` + `production`) + `sales` Core (`PedidoVenta`, `LineaPedido`, `Factura`)
**Rama:** `feature/api-sales-pedidos-enrrill`
**Archivos:**
- `backend/apps/sales/`: `permissions.py`, `urls.py`, `services/{__init__,pedido,factura}.py`, `serializers/{__init__,pedido,factura}.py`, `views_pedido.py`, `views_factura.py`, `tests/{__init__,test_modelos,test_pedido,test_factura}.py`
- `backend/apps/production/` *(Hito 0 y Hito 2)*: `permissions.py`, `urls.py`, `services/__init__.py`, `serializers/__init__.py`, `tests/{__init__,test_modelos}.py`

#### 🧱 Hito 0 — Base compartida y contratos de `sales` y `production` (bloqueante) — ✅ completado (`8fa5dc0`)
- [x] Crear los paquetes `services/`, `serializers/` y `tests/` en `backend/apps/sales/` y `backend/apps/production/`.
- [x] Migrar `sales/tests.py` → `sales/tests/test_modelos.py` y `production/tests.py` → `production/tests/test_modelos.py` (eliminando los `tests.py` sueltos y validando que la suite siga descubriendo todos los tests).
- [x] Implementar `sales/permissions.py` (`PermisoVentas`, `MATRIZ_PERMISOS`, `usuario_tiene_permiso`, `acceso_local_permitido`, `locales_operables`, `TienePermisoVentas`).
- [x] Implementar `production/permissions.py` (`PermisoProduccion`, `MATRIZ_PERMISOS`, `usuario_tiene_permiso`, `acceso_local_permitido`, `locales_operables`, `TienePermisoProduccion`).
- [x] Definir en `sales/services/__init__.py` y `production/services/__init__.py` (más archivos stub de cada dominio) todas las firmas públicas y docstrings con `NotImplementedError` para que Gaby, Luis y Pablo arranquen el Hito 1.

#### 📝 RF-37, RF-38, RF-39, RF-43 — Pedidos de Venta y Máquina de Estados (`services/pedido.py`) — ✅ completado
- [x] `listar_pedidos(usuario, *, local=None, vista=None, estado=None, cliente=None, search=None)`:
  - Soporta las dos vistas del RF-38: `vista="abiertos"` (`COTIZADO`, `CONFIRMADO`, `EN_PRODUCCION`, `LISTO`) y `vista="ventas"` (`ENTREGADO`, `FACTURADO`).
  - Aplica filtro multi-local vía `locales_operables(usuario)`.
- [x] `crear_pedido(usuario, *, cliente, local, lineas, moneda="USD", vendedor=None, fecha_compromiso=None)` y `actualizar_pedido(...)`:
  - Valida `acceso_local_permitido(usuario, local)` y genera código único con `ContadorCorrelativo.obtener_siguiente(TipoComprobante.PRESUPUESTO, local)`.
  - Valida coherencia de `LineaPedido` según `TipoLineaPedido` (`PRODUCTO`, `PRODUCTO_PERSONALIZADO`, `SERVICIO_PURO`) y reglas de medida.
  - Consulta precios al módulo `pricing` (RF-39) mediante adaptador desacoplado, guardando el snapshot en `precio_unitario` e `item_precio`. Solo permite modificar precios en estado `COTIZADO` (o con permiso de gerente/admin).
  - Recalcula y persiste `PedidoVenta.total` de forma atómica.
- [x] Transiciones de máquina de estados (RF-37):
  - `confirmar_pedido(pedido, *, usuario=None)` (`COTIZADO → CONFIRMADO`, asigna `confirmado_en`).
  - `enviar_a_produccion(pedido, *, usuario=None)` (`CONFIRMADO → EN_PRODUCCION`).
  - `marcar_pedido_listo(pedido, *, usuario=None)` (`CONFIRMADO | EN_PRODUCCION → LISTO`) y función fachada `marcar_pedido_listo_desde_produccion(pedido_id, *, usuario=None)` para consumo de Gaby.
  - `marcar_entregado(pedido, *, usuario=None)` (`LISTO → ENTREGADO`).
  - `anular_pedido(pedido, *, motivo, usuario=None)` (RF-43): exige `motivo` no vacío; bloquea si ya tiene factura activa (o exige anular factura primero); registra evento en `audit` vía hook desacoplado.
- [x] Endpoints (`views_pedido.py`):
  - `GET/POST /api/v1/sales/pedidos/`
  - `GET/PATCH /api/v1/sales/pedidos/{id}/`
  - `POST /api/v1/sales/pedidos/{id}/confirmar/`
  - `POST /api/v1/sales/pedidos/{id}/enviar-produccion/`
  - `POST /api/v1/sales/pedidos/{id}/marcar-listo/`
  - `POST /api/v1/sales/pedidos/{id}/entregar/`
  - `POST /api/v1/sales/pedidos/{id}/anular/`

#### 📝 RF-40, RF-41, RF-43 — Facturación Propia y Stock (`services/factura.py`) — ✅ completado
- [x] `emitir_factura(pedido, *, usuario, tipo="PROPIA")`:
  - Valida que el pedido esté en estado apto (`LISTO` o `ENTREGADO`), pertenezca a un local operable por el usuario y no tenga ya una factura `EMITIDA`.
  - Consulta el saldo del pedido vía `saldo_pedido(pedido)` (fachada de Luis) si aplica validación de cobro completo o permiso especial.
  - Obtiene numeración correlativa atómica con `ContadorCorrelativo.obtener_siguiente(TipoComprobante.FACTURA, pedido.local)`.
  - Descuenta stock del local vía `salida_de_stock(...)` para las líneas físicas (`PRODUCTO` / `PRODUCTO_PERSONALIZADO` con `variante`), usando el número de factura como `referencia`.
  - Cambia el estado de `PedidoVenta` a `FACTURADO` y deja preparado el hook hacia `documents` (factura y nota de entrega RF-41) y `audit`.
- [x] `anular_factura(factura, *, motivo, usuario)`:
  - Exige `motivo` no vacío (constraint `sales_factura_anulacion_ck`), marca `estado=ANULADA`, revierte stock en el local vía `entrada_a_stock(...)` (RF-43) y devuelve el pedido a estado consistente (o permite anular el pedido).
- [x] `datos_nota_entrega(pedido, *, usuario)`:
  - Expone estructura serializada de ítems físicos entregados lista para consumo de `documents` (RF-41).
- [x] Endpoints (`views_factura.py`):
  - `GET /api/v1/sales/facturas/` (filtros: `local`, `estado`, `tipo`, `fecha_desde`, `fecha_hasta`, `search`)
  - `GET /api/v1/sales/facturas/{id}/`
  - `POST /api/v1/sales/facturas/emitir/` (o `POST /api/v1/sales/pedidos/{id}/facturar/`)
  - `POST /api/v1/sales/facturas/{id}/anular/`
  - `GET /api/v1/sales/pedidos/{id}/nota-entrega/`

#### 🔌 Hito 2 — Ensamblado final de `sales` y `production` — 🚧 en curso
- [x] Registrar en `sales/urls.py` los viewsets de Enrrill (`pedidos` y sus acciones, `facturas` con `emitir` y `anular`). Los de Luis (`clientes`, `cobros`) quedan pendientes de que `feature/api-sales-clientes-cobros-luis` publique su Hito 1.
- [x] Registrar en `production/urls.py` los viewsets de Pablo (`maquinas` con `estado` y baja lógica, `operaciones`). Los de Gaby (`ordenes`, `pasos`, `consumos`) quedan pendientes de que `feature/api-production-ordenes-gaby` publique su Hito 1.
- [~] Conectar ganchos transversales: `audit` ya se invoca desde `services`; `documents` y `pricing` se activan solos cuando exista `documents.services` / `pricing.services` (hooks desacoplados con *fallback*). Suite completa verde: **403 passed**.
- [x] Pruebas de ensamblado: `sales/tests/test_urls.py` y `production/tests/test_urls.py` resuelven las rutas montadas.

#### 🌱 Tests (`tests/test_pedido.py`, `tests/test_factura.py`) — ✅ completado
- [x] Cotización multi-línea (`PRODUCTO`, `PRODUCTO_PERSONALIZADO`, `SERVICIO_PURO`) con mock/adaptador de `pricing` y bloqueo de precio tras confirmar.
- [x] Máquina de estados completa y rechazo de transiciones inválidas.
- [x] Filtros `vista=abiertos` vs `vista=ventas` y scope multi-local.
- [x] Emisión de factura con correlativo único por `(tipo, local, año)` y descuento real en `inventory.Stock`.
- [x] Anulación de factura y pedido con motivo obligatorio y reversa real de stock.

---

### 2. Gaby
**Módulo:** `production` Core (`OrdenProduccion`, `PasoProduccion`, `ConsumoMaterial`, cierre y costeo)
**Rama:** `feature/api-production-ordenes-gaby`
**Archivos:** `services/{orden,paso,consumo}.py`, `serializers/{orden,paso,consumo}.py`, `views_orden.py`, `views_paso.py`, `views_consumo.py`, `tests/{test_orden,test_paso,test_consumo}.py`

> **Antes de empezar Hito 1:** incorporar `feature/api-sales-pedidos-enrrill` en tu rama para recibir el Hito 0 (`permissions.py`, paquetes y firmas).

> **Cierre del módulo:** ver [22 Producción — alcance, limitaciones y mejoras](../22-produccion-ordenes-alcance-limitaciones-y-mejoras.md).

#### 📝 RF-30, RF-35 — Órdenes de Producción y Cierre (`services/orden.py`)
- [x] `listar_ordenes(usuario, *, local=None, estado=None, pedido_venta_id=None, search=None)`:
  - Devuelve órdenes donde `local_origen` o alguno de sus pasos pertenezca a `locales_operables(usuario)`.
- [x] `crear_orden(usuario, *, variante, cantidad, local_origen, pedido_venta_id=None, fecha_limite=None, pasos=None)`:
  - Valida `acceso_local_permitido(usuario, local_origen)` y genera código con `ContadorCorrelativo.obtener_siguiente(TipoComprobante.ORDEN_PRODUCCION, local_origen)`.
  - Si se provee `pasos`, crea la ruta inicial de `PasoProduccion` en la misma transacción.
  - Si proviene de `pedido_venta_id`, valida existencia y coordina transición de estado del pedido si aplica.
- [x] `iniciar_orden(orden, *, usuario=None)` y `anular_orden(orden, *, motivo="", usuario=None)`:
  - Controla transiciones válidas (`CREADA → EN_PRODUCCION → TERMINADA | ANULADA`); bloquea anulación si ya está `TERMINADA`.
- [x] `cerrar_orden(orden, *, usuario=None, moneda="USD")`:
  - Verifica que todos los pasos activos estén `TERMINADO` y exista al menos un paso.
  - Calcula `costo_materiales` a partir de los consumos útiles y desperdicios registrados sobre lotes/stock (convirtiendo según moneda si aplica).
  - Obtiene horas totales consultando `total_horas_orden(orden)` (fachada de Pablo) para calcular `costo_horas` y `costo_total = costo_materiales + costo_horas`, guardando `fecha_cierre = timezone.now()` (requisito del constraint `production_oc_cierre_ck`).
  - Ingresa automáticamente el producto terminado (`orden.variante`, `orden.cantidad`) al stock del **local del último paso** vía `entrada_a_stock(..., referencia=orden.codigo, usuario=usuario)`.
  - Si `orden.pedido_venta_id` no es nulo, invoca `marcar_pedido_listo_desde_produccion(orden.pedido_venta_id, usuario=usuario)` (fachada de `sales.services`).
- [x] Endpoints (`views_orden.py`):
  - `GET/POST /api/v1/production/ordenes/`
  - `GET/PATCH /api/v1/production/ordenes/{id}/`
  - `POST /api/v1/production/ordenes/{id}/iniciar/`
  - `POST /api/v1/production/ordenes/{id}/cerrar/`
  - `POST /api/v1/production/ordenes/{id}/anular/`

#### 📝 RF-31 — Ruta Multi-local por Pasos (`services/paso.py`)
- [x] `listar_pasos(usuario, *, orden_produccion=None, local=None, estado=None)`:
  - Filtra por locales operables del usuario (`local` del paso).
- [x] `agregar_paso(orden, *, orden_paso, tipo, local, trabajador=None, descripcion_tarea="", usuario=None)`:
  - Valida que la orden no esté `TERMINADA` ni `ANULADA`, y unicidad de `(orden, orden_paso)`.
- [x] `asignar_trabajador(paso, *, trabajador, usuario=None)`:
  - Valida acceso al local del paso y asigna `hr.Trabajador`.
- [x] `iniciar_paso(paso, *, usuario=None)` y `terminar_paso(paso, *, usuario=None)`:
  - Valida `acceso_local_permitido(usuario, paso.local)` (un operario de L02 no inicia/cierra pasos de L01).
  - Exige secuencia: no iniciar el paso `N` si el paso anterior `N-1` no está `TERMINADO` (regla de ruta encadenada).
  - Al iniciar el primer paso de una orden `CREADA`, pasa la orden automáticamente a `EN_PRODUCCION`.
  - Registra `iniciado_en` / `terminado_en` respetando `iniciado_en <= terminado_en`.
- [x] Endpoints (`views_paso.py`):
  - `GET/POST /api/v1/production/pasos/`
  - `GET/PATCH /api/v1/production/pasos/{id}/`
  - `POST /api/v1/production/pasos/{id}/iniciar/`
  - `POST /api/v1/production/pasos/{id}/terminar/`
  - `POST /api/v1/production/pasos/{id}/asignar/`

#### 📝 RF-32, RF-34 — Consumos por Medición y Desperdicio (`services/consumo.py`)
- [x] `registrar_consumo(paso, *, cantidad_consumida, unidad_medida, lote=None, stock=None, tipo="USO", motivo_desperdicio="", usuario=None)`:
  - Valida `acceso_local_permitido(usuario, paso.local)` y que `paso.estado == EN_PROCESO`.
  - Valida regla XOR (`lote` o `stock`, nunca ambos ni ninguno) y pertenencia del lote/stock al mismo `paso.local`.
  - Si `tipo == DESPERDICIO`, exige `motivo_desperdicio` no vacío (`production_consumo_motivo_ck`).
  - Integra con `inventory.services`:
    - Si es `lote`: descuenta vía `consumir_lote(lote, cantidad=cantidad_consumida, usuario=usuario, referencia=...)`.
    - Si es `stock`: descuenta vía `salida_de_stock(paso.local, cantidad_consumida, material=stock.material, variante=stock.variante, referencia=..., usuario=usuario)`.
  - Registra el `ConsumoMaterial` y vincula `movimiento_stock_id` si corresponde.
- [x] `listar_consumos(usuario, *, paso=None, orden_produccion=None, tipo=None)`.
- [x] Endpoints (`views_consumo.py`):
  - `GET/POST /api/v1/production/consumos/`
  - `GET /api/v1/production/consumos/{id}/`

#### 🌱 Tests (`tests/test_orden.py`, `tests/test_paso.py`, `tests/test_consumo.py`)
- [x] Creación de orden directa y desde pedido con ruta multi-local (L1 → L2).
- [x] Validación de encadenamiento de pasos y bloqueo por local ajeno (operario L1 no cierra paso de L2).
- [x] Consumo sobre `Lote` continuo descuenta `longitud_actual` en `inventory`; consumo `DESPERDICIO` exige motivo.
- [x] Cierre de orden exige pasos terminados, calcula costos (`costo_materiales + costo_horas` con `total_horas_orden`), ingresa producto terminado al `Stock` del último local y notifica pedido listo.

---

### 3. Luis
**Módulo:** `sales` — Clientes y Cobros Multi-Moneda (`Cliente`, `Cobro`)
**Rama:** `feature/api-sales-clientes-cobros-luis`
**Archivos:** `services/{cliente,cobro}.py`, `serializers/{cliente,cobro}.py`, `views_cliente.py`, `views_cobro.py`, `tests/{test_cliente,test_cobro}.py`

> **Antes de empezar Hito 1:** incorporar `feature/api-sales-pedidos-enrrill` en tu rama para recibir el Hito 0 (`permissions.py`, paquetes y firmas).

#### 📝 RF-36 — Gestión de Clientes e Historial (`services/cliente.py`)
- [ ] `listar_clientes(usuario, *, search=None, con_rif=None)`:
  - Búsqueda por `nombre`, `rif`, `telefono` o `correo` sobre clientes activos.
- [ ] `crear_cliente(usuario, *, nombre, telefono="", correo="", rif=None)`:
  - Normaliza `rif` vacío a `None` (consumidor final); evita duplicados activos de RIF cuando se provee.
- [ ] `actualizar_cliente(cliente, *, datos, usuario=None)` y `desactivar_cliente(cliente, *, usuario=None)` (baja lógica `activo=False`).
- [ ] `historial_pedidos_cliente(usuario, cliente)`:
  - Retorna los `PedidoVenta` del cliente filtrados por `locales_operables(usuario)` (un usuario de L01 ve los pedidos del cliente en L01; `es_global` ve todos).
- [ ] Endpoints (`views_cliente.py`):
  - `GET/POST /api/v1/sales/clientes/`
  - `GET/PATCH/DELETE /api/v1/sales/clientes/{id}/`
  - `GET /api/v1/sales/clientes/{id}/pedidos/`

#### 📝 RF-42 — Cobros Multi-Moneda y Cálculo de Saldo (`services/cobro.py`)
- [ ] `saldo_pedido(pedido)` *(exportada por fachada `sales.services` para consumo de Enrrill al facturar)*:
  - Calcula `total_pedido`, `total_pagado_usd` (sumando cobros activos: los `USD` directos y los `VES` divididos entre `tasa_aplicada.dolares_a_bs`) y `saldo_pendiente_usd`.
- [ ] `registrar_cobro(pedido, *, monto, moneda, metodo, referencia="", tasa_aplicada=None, usuario=None)`:
  - Valida `acceso_local_permitido(usuario, pedido.local)` y que el pedido no esté `ANULADO`.
  - Si `moneda == "VES"`: si no se pasa `tasa_aplicada`, resuelve `TasaCambio.obtener_vigente()`; si tampoco existe tasa activa registrada, lanza `ValidationError`/`ValueError` claro (respeta constraint `sales_cobro_tasa_bs_ck`).
  - Valida que el cobro no exceda el saldo pendiente del pedido (con tolerancia decimal de 0.01) y soporta abonos parciales o pago total.
- [ ] `anular_cobro(cobro, *, usuario=None)`:
  - Marca `activo=False` y `anulado_en=timezone.now()`, recalculando el saldo efectivo del pedido.
- [ ] `listar_cobros(usuario, *, pedido_venta=None, local=None, moneda=None, metodo=None, fecha_desde=None, fecha_hasta=None)`:
  - Filtrado por `locales_operables(usuario)` sobre `pedido_venta__local`.
- [ ] Endpoints (`views_cobro.py`):
  - `GET/POST /api/v1/sales/cobros/`
  - `GET /api/v1/sales/cobros/{id}/`
  - `POST /api/v1/sales/cobros/{id}/anular/`
  - `GET /api/v1/sales/pedidos/{id}/saldo/` (o action en `views_cobro.py` / detalle del pedido)

#### 🌱 Tests (`tests/test_cliente.py`, `tests/test_cobro.py`)
- [ ] CRUD de cliente, normalización de RIF vacío (consumidor final) y baja lógica.
- [ ] Historial de pedidos de cliente respetando scope multi-local del usuario.
- [ ] Cobro en `USD` y cobro en `VES` usando tasa vigente automática o explícita; rechazo si falta tasa en Bs.
- [ ] Abonos parciales acumulados, prevención de sobrepago y anulación de cobro restituyendo saldo pendiente.

---

### 4. Pablo
**Módulo:** `production` — Máquinas y Operaciones de Máquina (`Maquina`, `OperacionMaquina`)
**Rama:** `feature/api-production-maquinas-pablo`
**Archivos:** `services/{maquina,operacion}.py`, `serializers/{maquina,operacion}.py`, `views_maquina.py`, `views_operacion.py`, `tests/{test_maquina,test_operacion}.py`

> **Antes de empezar Hito 1:** incorporar `feature/api-sales-pedidos-enrrill` en tu rama para recibir el Hito 0 (`permissions.py`, paquetes y firmas).

#### 📝 RF-33 — Parque de Máquinas (`services/maquina.py`) — ✅ completado
- [x] `listar_maquinas(usuario, *, local=None, tipo=None, estado=None, search=None)`:
  - Filtra por `locales_operables(usuario)`.
- [x] `crear_maquina(usuario, *, codigo, nombre, local, tipo="OTRO", estado="OPERATIVA")`:
  - Valida `acceso_local_permitido(usuario, local)` y unicidad de `codigo`.
- [x] `actualizar_maquina(maquina, *, datos, usuario=None)`, `cambiar_estado_maquina(maquina, *, estado, usuario=None)` y `desactivar_maquina(maquina, *, usuario=None)` (baja lógica).
- [x] Endpoints (`views_maquina.py`):
  - `GET/POST /api/v1/production/maquinas/`
  - `GET/PATCH/DELETE /api/v1/production/maquinas/{id}/`
  - `PATCH /api/v1/production/maquinas/{id}/estado/`

#### 📝 RF-33 — Operaciones de Máquina y Horas Operativas (`services/operacion.py`) — ✅ completado
- [x] `registrar_operacion(paso, *, maquina, operador_trabajador, duracion_minutos, resultado="COMPLETADO", nota="", usuario=None)`:
  - Valida `acceso_local_permitido(usuario, paso.local)` y que `paso.estado == EN_PROCESO`.
  - Valida que `maquina.local_id == paso.local_id` y `maquina.estado == OPERATIVA`.
  - Crea `OperacionMaquina` y suma atómicamente `(duracion_minutos / Decimal("60"))` a `maquina.horas_operativas` con `select_for_update()`.
- [x] `listar_operaciones(usuario, *, paso=None, orden_produccion=None, maquina=None, operador=None, resultado=None)`:
  - Filtrado por `locales_operables(usuario)` y filtros útiles para eficiencia futura.
- [x] `total_horas_orden(orden)` *(exportada por fachada `production.services` para consumo de Gaby en `cerrar_orden`)*:
  - Suma `duracion_minutos` de las operaciones activas de todos los pasos de la orden y retorna el total en horas (`Decimal` cuantizado a 2 decimales) más desglose por tipo/resultado si se requiere.
- [x] Endpoints (`views_operacion.py`):
  - `GET/POST /api/v1/production/operaciones/`
  - `GET /api/v1/production/operaciones/{id}/`

#### 🌱 Tests (`tests/test_maquina.py`, `tests/test_operacion.py`) — ✅ completado (33 tests)
- [x] CRUD de máquinas con scope multi-local y transición de estados (`OPERATIVA`, `MANTENIMIENTO`, `INACTIVA`).
- [x] Registro de operación valida paso `EN_PROCESO`, máquina operativa y coincidencia de local entre máquina y paso.
- [x] Acumulación exacta de `horas_operativas` en `Maquina` tras múltiples operaciones.
- [x] `total_horas_orden(orden)` suma correctamente operaciones de múltiples pasos y excluye inactivas.

---

## 📜 Contrato del Hito 0 (fijado en `feature/api-sales-pedidos-enrrill`)

### Firmas públicas exportadas en `backend.apps.sales.services`

| Archivo | Funciones exportadas | Responsable |
| :--- | :--- | :--- |
| `pedido.py` | `listar_pedidos`, `obtener_pedido`, `crear_pedido`, `actualizar_pedido`, `confirmar_pedido`, `enviar_a_produccion`, `marcar_pedido_listo`, `marcar_pedido_listo_desde_produccion`, `marcar_entregado`, `anular_pedido` | Enrrill |
| `factura.py` | `listar_facturas`, `obtener_factura`, `emitir_factura`, `anular_factura`, `datos_nota_entrega` | Enrrill |
| `cliente.py` | `listar_clientes`, `obtener_cliente`, `crear_cliente`, `actualizar_cliente`, `desactivar_cliente`, `historial_pedidos_cliente` | Luis |
| `cobro.py` | `listar_cobros`, `registrar_cobro`, `anular_cobro`, `saldo_pedido` | Luis |

### Firmas públicas exportadas en `backend.apps.production.services`

| Archivo | Funciones exportadas | Responsable |
| :--- | :--- | :--- |
| `orden.py` | `listar_ordenes`, `obtener_orden`, `crear_orden`, `iniciar_orden`, `cerrar_orden`, `anular_orden` | Gaby |
| `paso.py` | `listar_pasos`, `agregar_paso`, `asignar_trabajador`, `iniciar_paso`, `terminar_paso` | Gaby |
| `consumo.py` | `listar_consumos`, `registrar_consumo` | Gaby |
| `maquina.py` | `listar_maquinas`, `obtener_maquina`, `crear_maquina`, `actualizar_maquina`, `cambiar_estado_maquina`, `desactivar_maquina` | Pablo |
| `operacion.py` | `listar_operaciones`, `registrar_operacion`, `total_horas_orden` | Pablo |

### Permisos RBAC (`permissions.py`)

- **`sales/permissions.py` (`PermisoVentas`):** `sales.cliente.ver`, `sales.cliente.administrar`, `sales.pedido.ver`, `sales.pedido.crear`, `sales.pedido.modificar_precio`, `sales.pedido.anular`, `sales.cobro.ver`, `sales.cobro.registrar`, `sales.cobro.anular`, `sales.factura.ver`, `sales.factura.emitir`, `sales.factura.anular`.
- **`production/permissions.py` (`PermisoProduccion`):** `production.maquina.ver`, `production.maquina.administrar`, `production.orden.ver`, `production.orden.crear`, `production.orden.cerrar`, `production.orden.anular`, `production.paso.operar`, `production.consumo.registrar`, `production.operacion.registrar`.
- En ambos módulos se replican `usuario_tiene_permiso`, `acceso_local_permitido` y `locales_operables` siguiendo el patrón de `backend/apps/inventory/permissions.py`.

---

## 🚀 Secuencia de Trabajo (Hitos)

```mermaid
flowchart LR
    H0["Hito 0<br/>Enrrill: paquetes + firmas<br/>permissions + test_modelos"] --> H1["Hito 1<br/>4 ramas en paralelo<br/>services + serializers + views + tests"]
    H1 --> H2["Hito 2<br/>Enrrill: urls.py,<br/>ganchos externos,<br/>suite verde"]
    H2 --> H3["Hito 3<br/>Ramas de resumen<br/>→ upstream/develop"]
```

1. **Hito 0 (Enrrill, bloqueante):** estructura de paquetes, migración de `test_modelos.py`, `permissions.py` y stubs en `feature/api-sales-pedidos-enrrill`. **Gaby, Luis y Pablo incorporan esta rama antes de arrancar el Hito 1.**
2. **Hito 1 (Paralelo):** cada integrante implementa su dominio completo (`services → serializers → views → tests`) dentro de sus archivos exclusivos.
3. **Hito 2 (Enrrill):** integra los 4 dominios en `sales/urls.py` y `production/urls.py`, conecta los ganchos con `pricing`, `audit` y `documents` y deja `flake8` + `pytest` en verde.
4. **Hito 3 (Cierre):** consolidación en ramas de resumen hacia `upstream/develop` para revisión del Grupo de Gestión.

---

## 🌿 Flujo Git Paso a Paso

```bash
# 1. Cambiarse a su rama asignada (ya creadas desde develop)
git checkout feature/api-sales-pedidos-enrrill          # Enrrill
git checkout feature/api-production-ordenes-gaby        # Gaby
git checkout feature/api-sales-clientes-cobros-luis     # Luis
git checkout feature/api-production-maquinas-pablo      # Pablo

# 2. Traer el Hito 0 antes de empezar el Hito 1 (Gaby, Luis y Pablo)
git fetch origin
git merge origin/feature/api-sales-pedidos-enrrill

# 3. Verificar calidad y pruebas locales antes de subir
source venv/bin/activate
python manage.py check
flake8 backend/ manage.py
pytest

# 4. Guardar con Conventional Commits y subir
git add backend/apps/<tu_modulo>/
git commit -m "feat(<modulo>): <título en imperativo>" -m "- detalle 1" -m "- detalle 2"
git push origin <tu_rama>
```

---

## Referencias

- [Tareas Generales (6 Equipos)](tareas-general-equipos.md)
- [Tareas Grupo Backend (Inventario)](tareas-grupo-backend-inventario.md)
- [03 Requerimientos del sistema](../03-requerimientos-del-sistema.md) — RF-30 a RF-43.
- [05 Flujos de proceso](../05-flujos-de-proceso.md) — Flujo 2 (Producción) y Flujo 3 (Ventas).
- [10 Git flow y normas del equipo](../10-git-flow-y-normas-del-equipo.md)
- [11 Normas de código y POO](../11-normas-de-codigo-y-poo.md)
- [14 Convenciones de commits](../14-convenciones-de-commits.md)
- [15 Normas de pruebas](../15-normas-de-pruebas.md)
