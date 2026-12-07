---
status: vigente
type: documento
tags:
  - tareas
  - backend
  - frontend
  - equipos
  - planificacion
created: 2026-12-07
version: 1.0
---

# DLL Sublimados — Asignación General de Módulos Faltantes (6 Equipos)

Documento operativo maestro para distribuir el desarrollo **Backend** y **Frontend** de los módulos pendientes entre los **6 equipos** del proyecto (3 equipos de Backend —uno de ellos Full Stack— y 3 equipos dedicados de Frontend).

**Estado de partida:**
- La capa de **Base de Datos** está terminada y migrada en Neon ([12 Estado del código vs especificación](../12-estado-del-codigo-vs-especificacion.md)). **No se modifican `models.py`, `admin.py` ni migraciones.**
- Módulos **ya completados** (Back + Front): `inventory`, `catalog` y base de `core`/`auth` (login JWT, `LocalViewSet`, `UsuarioViewSet` lectura, `PerfilUsuarioView`).
- Módulos **en curso fuera de este reparto**: `hr` (Trabajadores) y gestión de usuarios/perfil (`core.Usuario`), a cargo de otra compañera.

---

## 1. Resumen de Equipos, Módulos y Contrapartes

| Equipo | Rol / Alcance | Módulos asignados | Dificultad | Contraparte |
| :--- | :--- | :--- | :--- | :--- |
| **Enrrill (yo)** | **Full Stack (Back + Front)** | `sales` + `production` | Muy Alta + Muy Alta | Autónomo (Back + Front) |
| **Mariannys** | **Backend** | `purchasing` + `pricing` + `core.TasaCambio` | Alta + Media + Baja | **Oliver** (`purchasing`, `TasaCambio`) y **Oliver Andrade** (`pricing`) |
| **Angel Medina** | **Backend** | `documents` + `reports` + `audit` | Alta + Media + Media | **Luis** (`documents`) y **Oliver Andrade** (`reports`, `audit`) |
| **Oliver** | **Frontend** | `compras` (`purchasing`) + pantalla `TasaCambio` (`core`) | Alta + Baja | **Mariannys** |
| **Luis** | **Frontend** | `documentos` (`documents`) | Alta | **Angel Medina** |
| **Oliver Andrade** | **Frontend** | `precios` (`pricing`) + `reportes` (`reports`) + `auditoria` (`audit`) | Media + Media + Media | **Mariannys** (`pricing`) y **Angel Medina** (`reports`, `audit`) |

---

## 2. Reglas de Oro para Trabajar en Paralelo (Cero Colisiones)

1. **Propiedad exclusiva de carpetas:**
   - **Backend:** cada equipo trabaja únicamente dentro de `backend/apps/<su_modulo>/` (`services.py` o `services/`, `serializers.py`, `views.py`, `permissions.py`, `urls.py`, `tests/`).
   - **Frontend:** cada equipo trabaja únicamente dentro de `frontend/src/features/<su_modulo>/`. La integración en [router.jsx](../../frontend/src/app/router.jsx) y [Sidebar.jsx](../../frontend/src/app/layout/Sidebar.jsx) se hace al cerrar el PR de la feature.
2. **Lógica de negocio en `services.py`:** las vistas y serializadores deben mantenerse delgados.
3. **Contratos de API antes de codificar UI:** cada pareja Back ↔ Front acuerda el formato JSON siguiendo [21 Guía de consumo de APIs](../21-guia-consumo-apis-frontend-y-bruno.md) antes de empezar las pantallas.
4. **Ramas Git desde `develop`:**
   - Backend: `feature/api-<modulo>-<responsable>`
   - Frontend: `feature/ui-<modulo>-<responsable>`
   - Full Stack: `feature/<modulo>-enrrill`
5. **Validación obligatoria antes de PR:**
   - Backend: `flake8 backend/ manage.py` y `pytest` (PostgreSQL local con `backend.config.settings_test`, nunca contra Neon).
   - Frontend: `npm run build` sin errores en `frontend/`.

---

## 3. Desglose de Tareas por Equipo

### 3.1 Enrrill (Full Stack: Back + Front) — `sales` y `production`

* **Ramas sugeridas:** `feature/sales-enrrill`, `feature/production-enrrill`
* **Rutas de código:**
  - Back: `backend/apps/sales/`, `backend/apps/production/`
  - Front: `frontend/src/features/ventas/`, `frontend/src/features/produccion/`

#### Módulo `sales` (RF-36 a RF-43) — Dificultad: Muy Alta
- **Modelos existentes:** `Cliente`, `PedidoVenta`, `LineaPedido`, `Cobro`, `Factura`.
- **Backend:**
  - CRUD de `Cliente` filtrado por local / global e historial de pedidos.
  - Servicio de `PedidoVenta` + `LineaPedido` con máquina de estados (`cotizado` → `confirmado` → `en producción` → `listo` → `entregado` → `facturado` / `anulado`).
  - Consulta y bloqueo de precios desde `pricing` al cotizar (RF-39).
  - Registro de `Cobro` multi-moneda (`USD`/`VES`) usando `core.TasaCambio` (RF-42).
  - Emisión de `Factura` propia con numeración correlativa por local/año y descuento de stock en `inventory` (RF-40).
  - Anulación con justificación obligatoria, reversa de stock y registro en `audit` (RF-43).
- **Frontend (`ventas`):**
  - Dos vistas principales: **Pedidos abiertos** y **Ventas facturadas/entregadas** (RF-38).
  - Formulario de pedido multi-línea con cálculo en vivo desde `pricing`, modal de cobros multi-moneda y flujo de anulación.

#### Módulo `production` (RF-30 a RF-35) — Dificultad: Muy Alta
- **Modelos existentes:** `Maquina`, `OrdenProduccion`, `PasoProduccion`, `ConsumoMaterial`, `OperacionMaquina`.
- **Lo que ya existe en Front:** [MateriaPrimaPage.jsx](../../frontend/src/features/produccion/pages/MateriaPrimaPage.jsx) y `NavegacionProduccion.jsx` (reutilizan lotes de inventario). **Conservar sin duplicar.**
- **Backend:**
  - CRUD de `Maquina` y gestión de `OrdenProduccion` (desde pedido de `sales` o directa) con `PasoProduccion` encadenados entre los 3 locales (RF-30, RF-31).
  - Registro de `ConsumoMaterial` por medición sobre lotes de `inventory` y registro separado de desperdicio con motivo (RF-32, RF-34).
  - Registro de `OperacionMaquina` (máquina, operador, duración, resultado) (RF-33).
  - Cierre de orden con entrada automática de producto terminado al stock del último local y cálculo de costo de ejecución (RF-35).
- **Frontend (`produccion`):**
  - Tablero de órdenes y pasos por local (diseño responsivo usable en tablet, RNF-01), modales de consumo sobre lote, desperdicio y operaciones de máquina.

---

### 3.2 Mariannys (Backend) — `purchasing` + `pricing` + `core.TasaCambio`

* **Ramas sugeridas:** `feature/api-core-tasa-mariannys`, `feature/api-pricing-mariannys`, `feature/api-purchasing-mariannys`
* **Rutas de código:** `backend/apps/core/`, `backend/apps/pricing/`, `backend/apps/purchasing/`

#### Prioridad 1 (Semana 1 — Desbloqueadores)
1. **`core.TasaCambio` (RNF-05):**
   - Endpoints para listar histórico, consultar tasa vigente del día y registrar nueva tasa (solo `admin`/`gerente` según permisos).
   - *Desbloquea:* `purchasing` y `sales`.
2. **`pricing` (RF-44 a RF-47) — Dificultad: Media:**
   - **Modelos existentes:** `ItemMatrizPrecios`, `HistorialCambioPrecio`, `ParametroFormula`.
   - CRUD de matriz de precios (combinación producto/servicio/material/medida) y parámetros de fórmula (`base × margen × impuesto`).
   - Endpoint de cálculo/cotización para consumo de `sales` y vista de vendedor.
   - Registro automático append-only en `HistorialCambioPrecio` ante cada cambio de valor.

#### Prioridad 2
3. **`purchasing` (RF-25 a RF-29) — Dificultad: Alta:**
   - **Modelos existentes:** `Empresa`, `Proveedor`, `OrdenCompra`, `LineaOrdenCompra`, `RecepcionCompra`, `LineaRecepcionCompra`, `FacturaCompra`, `HistorialPrecioProveedor`.
   - CRUD de `Empresa` y `Proveedor` con histórico de compras (RF-25).
   - Flujo `OrdenCompra` → `RecepcionCompra` (parcial o total) que genera entradas/lotes en `inventory` al local comprador (RF-26).
   - Registro de `FacturaCompra` con carga de imagen/PDF y conversión multi-moneda (`USD`/`VES`) usando `TasaCambio` (RF-27, RF-29).
   - Comparador de precios por proveedor (`HistorialPrecioProveedor`) con detección del menor precio y alertas de variación/anomalía (RF-28).

---

### 3.3 Angel Medina (Backend) — `documents` + `reports` + `audit`

* **Ramas sugeridas:** `feature/api-reports-audit-angel`, `feature/api-documents-angel`
* **Rutas de código:** `backend/apps/reports/`, `backend/apps/audit/`, `backend/apps/documents/`

#### Prioridad 1 (Semana 1 — Desbloqueadores)
1. **`reports` — Endpoint de Dashboard (RF-56):**
   - Implementar `GET /api/v1/reports/dashboard/` respetando exactamente el contrato que ya consume [reportesApi.js](../../frontend/src/features/reportes/api/reportesApi.js) (`ventas_hoy`, `pedidos_en_produccion`, `stock_critico`), filtrado por local o global según `Usuario.es_global`.
2. **`audit` — Helper transversal y consultas (RF-06 a RF-09) — Dificultad: Media:**
   - **Modelos existentes:** `BitacoraAccion`, `BitacoraStock` (append-only).
   - Exponer servicio/helper reutilizable (ej. `registrar_accion(...)`) para que los demás módulos de Backend registren acciones (usuario, entidad, valores antes/después, IP) sin duplicar lógica.
   - Endpoints de consulta filtrables por local, fecha, usuario y módulo + exportación CSV/PDF para panel admin.

#### Prioridad 2
3. **`documents` (RF-52 a RF-55) — Dificultad: Alta:**
   - **Modelos existentes:** `PlantillaDocumento`, `Documento` (usa `core.ContadorCorrelativo`).
   - CRUD de `PlantillaDocumento` editables por admin (logos, datos fiscales, condiciones) (RF-53).
   - Servicio generador transversal de PDFs (factura propia, nota de entrega, orden de producción, planilla de transferencia, acta de desperdicio) con numeración correlativa atómica por `(tipo, local, año)` (RF-52, RF-54).
   - Repositorio de `Documento` emitido con búsqueda por cliente, local, fecha y tipo (RF-55).
4. **`reports` — Reportes analíticos y exportación (RF-57, RF-58) — Dificultad: Media:**
   - Endpoints de reportes: ventas por local/periodo, comparativa de proveedores, giro de inventario y desempeño de producción por máquina, con exportación CSV/PDF.

---

### 3.4 Oliver (Frontend) — `compras` + `core.TasaCambio`

* **Ramas sugeridas:** `feature/ui-core-tasa-oliver`, `feature/ui-compras-oliver`
* **Rutas de código:** `frontend/src/features/compras/` (y componente/página de tasa de cambio en configuración/core)
* **Contraparte Backend:** **Mariannys**
* **Tareas:**
  - **Tasa de Cambio (`core.TasaCambio`):** vista/modal para consultar historial de tasas y actualizar la tasa del día (visible según RBAC).
  - **Proveedores y Empresas:** listado, filtros, alta/edición y vista de historial de compras por proveedor (RF-25).
  - **Órdenes de Compra y Recepción:** creación de OC multi-moneda (`USD`/`VES`), recepción parcial/total vinculada al ingreso de stock y carga de facturas adjuntas (imagen/PDF) (RF-26, RF-27, RF-29).
  - **Comparador de precios:** tabla comparativa por material/UM/proveedor destacando el menor costo y alertas de variación (RF-28).

---

### 3.5 Luis (Frontend) — `documentos`

* **Ramas sugeridas:** `feature/ui-documentos-luis`
* **Rutas de código:** `frontend/src/features/documentos/`
* **Contraparte Backend:** **Angel Medina**
* **Tareas:**
  - **Configurador de plantillas:** listado y editor de `PlantillaDocumento` para administración (datos fiscales, logo, condiciones por tipo de documento) (RF-53).
  - **Repositorio de documentos emitidos:** tabla buscable y filtrable por cliente, local, fecha y tipo de documento (RF-55).
  - **Previsualización, descarga e impresión:** visor/descarga del PDF emitido e integración de acciones de impresión reutilizables por otros módulos (RF-52, RF-58).

---

### 3.6 Oliver Andrade (Frontend) — `precios` + `reportes` + `auditoria`

* **Ramas sugeridas:** `feature/ui-precios-oliver-andrade`, `feature/ui-reportes-oliver-andrade`, `feature/ui-auditoria-oliver-andrade`
* **Rutas de código:** `frontend/src/features/precios/`, `frontend/src/features/reportes/`, `frontend/src/features/auditoria/`
* **Contraparte Backend:** **Mariannys** (`pricing`) y **Angel Medina** (`reports`, `audit`)
* **Tareas:**
  - **Precios (`precios`, RF-44 a RF-47):**
    - Vista de consulta/cotización de la matriz para vendedores.
    - Vista de mantenimiento para administrador (edición de precios base, parámetros de fórmula margen/impuesto) e historial de cambios (`HistorialCambioPrecio`).
  - **Reportes (`reportes`, RF-56 a RF-58):**
    - Conservar [DashboardPage.jsx](../../frontend/src/features/reportes/pages/DashboardPage.jsx) existente (solo validar integración real cuando Angel Medina entregue el endpoint).
    - Construir la sección `/reportes`: vistas por local/periodo (ventas, comparativa de proveedores, giro de inventario, desempeño por máquina) y botones de exportación CSV/PDF e impresión.
  - **Auditoría (`auditoria`, RF-06 a RF-09):**
    - Conservar [MovimientosPage.jsx](../../frontend/src/features/auditoria/pages/MovimientosPage.jsx) existente.
    - Agregar pestaña/vista de **Bitácora de acciones de usuario** (filtros por local, fecha, usuario, módulo; detalle antes/después) y **Panel de auditoría** con exportación CSV/PDF.

---

## 4. Orden de Dependencias y Hitos

```mermaid
flowchart LR
  H1["Hito 1 (Semana 1): Desbloqueadores"] --> H2["Hito 2: Flujos Principales"]
  H2 --> H3["Hito 3: Integración Cruzada y QA"]

  subgraph H1_Items ["Hito 1 — Base transversal"]
    T1["Mariannys: core.TasaCambio + pricing"]
    T2["Angel Medina: /reports/dashboard/ + helper audit"]
  end

  subgraph H2_Items ["Hito 2 — Módulos por equipo"]
    M1["Enrrill: production + sales"]
    M2["Mariannys + Oliver: purchasing + TasaCambio UI"]
    M3["Angel Medina + Luis: documents"]
    M4["Oliver Andrade: precios + reportes + auditoria UI"]
  end
```

1. **Hito 1 (Desbloqueadores):** Mariannys entrega `core.TasaCambio` y `pricing`; Angel Medina entrega `GET /api/v1/reports/dashboard/` y el helper transversal de `audit`.
2. **Hito 2 (Desarrollo paralelo):** cada pareja Back ↔ Front implementa su módulo sobre contratos acordados; Enrrill avanza `production` y `sales`.
3. **Hito 3 (Integración y pruebas):** conexión de `sales`/`purchasing`/`production` con `documents` (PDFs) y `audit` (bitácora automática), más corrida completa de `pytest` y `npm run build`.

