# Documentación: Módulo de Inventario — Frontend

## 1. Introducción

El módulo de inventario cubre la operación real de existencias del negocio de sublimación: catálogo de productos y materias primas, trazabilidad por lote, transferencias entre los tres locales, historial de movimientos, niveles mínimos, alertas, stock consolidado y valorización.

Esta versión documenta la implementación final del frontend (`feature/modulo-productos`), que consume la API REST real bajo `/api/v1/`. Ya no existen datos mock, rutas `/inventory/items/` ni ajustes manuales de stock por producto.

## 2. Alcance

- **Catálogo solo lectura**: productos, variantes y materias primas se consultan desde `/catalog/`; el inventario no escribe en ese módulo.
- **Trazabilidad por lote**: entradas, consumos, cambios de estado y desperdicio se registran contra `Lote`.
- **Transferencias entre locales**: guías con ciclo `BORRADOR → EN_TRANSITO → RECIBIDA` y rechazo con motivo.
- **Control y reportes**: niveles mínimos, alertas de stock, movimientos, consolidado y valorización en `USD` / `VES`.
- **RBAC de interfaz**: cada rol ve únicamente las subvistas y acciones que le corresponden; el backend conserva la autoridad final.

## 3. Arquitectura del Módulo

### 3.1 Estructura de archivos

```
frontend/src/features/inventario/
├── api/
│   └── inventarioService.js          # Contrato HTTP, estados y validaciones de payload
├── hooks/
│   ├── useInventario.js              # Catálogo de productos / materia prima (solo lectura)
│   ├── useCatalogosInventario.js     # Locales y materiales compartidos por filtros
│   ├── useLotes.js                   # Listado y acciones de lotes
│   ├── useGuiasTransferencia.js      # Listado, detalle y transiciones de guías
│   ├── useNivelesMinimos.js          # CRUD de umbrales mínimos
│   ├── useAlertasStock.js            # Alertas sin paginación
│   ├── useMovimientos.js             # Auditoría paginada de solo lectura
│   ├── useStockConsolidado.js        # Consolidado sin paginación
│   └── useValorizacion.js            # Valorización paginada y totales
├── pages/
│   ├── InventarioPage.jsx            # /inventario
│   ├── LotesPage.jsx                 # /inventario/lotes
│   ├── TransferenciasPage.jsx        # /inventario/transferencias
│   ├── MovimientosPage.jsx           # /inventario/movimientos
│   ├── NivelesMinimosPage.jsx        # /inventario/niveles-minimos
│   ├── AlertasStockPage.jsx          # /inventario/alertas
│   ├── StockConsolidadoPage.jsx      # /inventario/consolidado
│   └── ValorizacionPage.jsx          # /inventario/valorizacion
├── components/
│   ├── NavegacionInventario.jsx      # Subnavegación filtrada por RBAC
│   ├── ContenedorTabla.jsx           # Estados cargando / error / vacío
│   ├── SinPermisoInventario.jsx      # Bloqueo por acceso directo sin permiso
│   ├── Modal.jsx                     # Base de modales
│   ├── ModalConfirmacion.jsx         # Confirmaciones explícitas
│   ├── CampoSelect.jsx               # Select reutilizable
│   ├── PaginacionSimple.jsx          # Paginador común
│   ├── BadgeStock.jsx                # Nivel de stock
│   ├── BadgeEstadoLote.jsx           # Estado de lote
│   ├── BadgeEstadoGuia.jsx           # Estado de guía
│   ├── BadgeSeveridadAlerta.jsx      # Severidad de alerta
│   ├── ColorDot.jsx                  # Muestra de color
│   ├── TablaInventario.jsx           # Catálogo (productos / materiales)
│   ├── FiltrosInventario.jsx
│   ├── ModalProducto.jsx             # Alta/edición del catálogo legado
│   ├── ModalAjusteStock.jsx          # Conservado para Auditoría, oculto en la UI
│   ├── TablaLotes.jsx
│   ├── FiltrosLotes.jsx
│   ├── ModalLote.jsx
│   ├── ModalEntradaLote.jsx
│   ├── ModalConsumoLote.jsx
│   ├── ModalDesperdicioLote.jsx
│   ├── ModalEstadoLote.jsx
│   ├── TablaGuias.jsx
│   ├── FiltrosGuias.jsx
│   ├── ModalGuia.jsx                 # Alta/edición con constructor de líneas
│   ├── ModalDetalleGuia.jsx          # Detalle y líneas transportadas
│   ├── ModalDespacharGuia.jsx
│   ├── ModalRecibirGuia.jsx          # Recepción total o parcial
│   ├── ModalRechazarGuia.jsx         # Motivo obligatorio
│   ├── TablaNivelesMinimos.jsx
│   ├── FiltrosNivelesMinimos.jsx
│   ├── ModalNivelMinimo.jsx
│   ├── TablaAlertas.jsx
│   ├── FiltrosAlertas.jsx
│   ├── TablaMovimientos.jsx
│   ├── FiltrosMovimientos.jsx
│   ├── TablaConsolidado.jsx
│   ├── FiltrosConsolidado.jsx
│   ├── TablaValorizacion.jsx
│   └── FiltrosValorizacion.jsx
└── utils/
    ├── relaciones.js                 # Lectura tolerante de FK anidadas o planas
    ├── presentacion.js               # Fechas, locales, usuarios y cantidades
    ├── lotes.js                      # Etiquetas de estados/orígenes de lote
    ├── guias.js                      # Etiquetas, badges y helpers de guías
    ├── catalogos.js                  # Catálogos visuales del catálogo de productos
    └── alertas.js                    # Severidad, faltante y alcance de alertas
```

### 3.2 Capas

```
Página (pages/)
   ↓ compone
Hook de pantalla (hooks/)  ──►  utilidades de presentación (utils/)
   ↓ llama
Servicio API (api/inventarioService.js)
   ↓ usa
services/http.js + services/errores.js + utils/paginacion.js + utils/decimales.js
```

- **Páginas**: composición visual, cabecera, navegación, filtros, tabla y modales. No contienen lógica de red.
- **Hooks**: estado, paginación, filtros, apertura de modales, acciones y manejo de errores.
- **Servicio**: rutas, normalización de payloads, validaciones previas y constantes de estados.
- **Utilidades**: formateo y lectura tolerante de campos; nunca convierten decimales a `Number`.

### 3.3 Flujo de datos

```
Usuario → Página → Hook → inventarioService → http (/api/v1) → DRF
                                   ↑
                     normalizarPagina / manejarErrorHttp / decimales
```

## 4. Rutas del Frontend

Todas las rutas viven dentro de la SPA protegida por `RutaProtegida` y `AppShell`, y se cargan con `lazy()`.

| # | Ruta | Página | Hook | Descripción |
|---|------|--------|------|-------------|
| 1 | `/inventario` | `InventarioPage` | `useInventario` | Catálogo de productos/variantes y materia prima, solo lectura |
| 2 | `/inventario/lotes` | `LotesPage` | `useLotes` | Lotes con trazabilidad, entradas, consumo, estado y desperdicio |
| 3 | `/inventario/transferencias` | `TransferenciasPage` | `useGuiasTransferencia` | Guías entre locales y sus transiciones |
| 4 | `/inventario/movimientos` | `MovimientosPage` | `useMovimientos` | Historial de movimientos de stock, solo lectura |
| 5 | `/inventario/niveles-minimos` | `NivelesMinimosPage` | `useNivelesMinimos` | Umbrales de alerta por local e ítem |
| 6 | `/inventario/alertas` | `AlertasStockPage` | `useAlertasStock` | Alertas locales/globales sin paginación |
| 7 | `/inventario/consolidado` | `StockConsolidadoPage` | `useStockConsolidado` | Stock total y reservado entre locales |
| 8 | `/inventario/valorizacion` | `ValorizacionPage` | `useValorizacion` | Valor del inventario en `USD` / `VES` |

La subnavegación (`NavegacionInventario.jsx`) muestra solo las rutas permitidas para el rol. Un acceso directo por URL a una subvista restringida renderiza `SinPermisoInventario`; el backend puede responder igualmente `403`.

## 5. Matriz RBAC

Acciones expuestas en `frontend/src/utils/rbac.js` y consumidas con `usePermisos()`.

| Acción | admin | gerente | operario | vendedor |
|--------|:-----:|:-------:|:--------:|:--------:|
| Ver catálogo y stock | ✅ | ✅ | ✅ | ✅ |
| Ver lotes | ✅ | ✅ | ✅ | ✅ |
| Crear lote | ✅ | ✅ | ✅ | — |
| Registrar entrada de lote | ✅ | ✅ | ✅ | — |
| Registrar consumo de lote | ✅ | ✅ | ✅ | — |
| Marcar desperdicio | ✅ | ✅ | — | — |
| Cambiar estado de lote | ✅ | ✅ | — | — |
| Ver transferencias | ✅ | ✅ | ✅ | ✅ |
| Crear / editar transferencia | ✅ | ✅ | ✅ | — |
| Despachar transferencia | ✅ | ✅ | ✅ | — |
| Recibir transferencia | ✅ | ✅ | ✅ | — |
| Rechazar transferencia | ✅ | ✅ | ✅ | — |
| Ver movimientos | ✅ | ✅ | ✅ | — |
| Ver niveles mínimos | ✅ | ✅ | ✅ | ✅ |
| Gestionar niveles mínimos | ✅ | ✅ | — | — |
| Ver alertas | ✅ | ✅ | ✅ | ✅ |
| Ver consolidado | ✅ | ✅ | — | — |
| Ver valorización | ✅ | ✅ | — | — |

Notas:

- `vendedor` queda en modo lectura en catálogo, lotes, transferencias, niveles mínimos y alertas.
- `operario` opera lotes y transferencias, pero no administra desperdicio, estados de lote, niveles mínimos, consolidado ni valorización.
- `admin` y `gerente` tienen la matriz completa.
- La UI solo oculta o deshabilita controles; la autorización definitiva es del backend.

## 6. Contrato de API

Prefijo global: `/api/v1`. Todas las listas paginadas usan `page` y responden con `count`, `next`, `previous` y `results` (20 registros por página).

### 6.1 Catálogo (solo lectura)

```
GET /catalog/categorias/
GET /catalog/subcategorias/
GET /catalog/unidades-medida/
GET /catalog/tallas/
GET /catalog/materiales/
GET /catalog/productos/
GET /catalog/variantes/
GET /catalog/servicios/
```

No se envían `POST`, `PUT`, `PATCH` ni `DELETE` contra `/catalog/`.

### 6.2 Lotes

```
GET   /inventory/lotes/
GET   /inventory/lotes/{id}/
POST  /inventory/lotes/
POST  /inventory/lotes/{id}/entrada/
POST  /inventory/lotes/{id}/consumo/
POST  /inventory/lotes/{id}/marcar-desperdicio/
PATCH /inventory/lotes/{id}/estado/
```

No se usa `PUT`/`PATCH`/`DELETE` genérico sobre `/lotes/`.

### 6.3 Guías de transferencia

```
GET   /inventory/guias-transferencia/
GET   /inventory/guias-transferencia/{id}/
POST  /inventory/guias-transferencia/
PUT   /inventory/guias-transferencia/{id}/     (solo BORRADOR)
PATCH /inventory/guias-transferencia/{id}/     (solo BORRADOR)
POST  /inventory/guias-transferencia/{id}/despachar/
POST  /inventory/guias-transferencia/{id}/recibir/
POST  /inventory/guias-transferencia/{id}/rechazar/
```

No se envía `DELETE`; el cierre del ciclo se hace por estado.

### 6.4 Control y reportes

```
GET         /inventory/movimientos/            (paginado, solo lectura)
GET/POST    /inventory/niveles-minimos/
PATCH/DELETE /inventory/niveles-minimos/{id}/
GET         /inventory/alertas-stock/          (lista simple)
GET         /inventory/stocks/consolidado/     (lista simple)
GET         /inventory/valorizacion/           (paginado)
```

## 7. Pantallas

### 7.1 Catálogo (`/inventario`)

- Pestañas **Productos** y **Materia prima**.
- Productos: variantes con `sku`, talla, color, código de barras y stock.
- Materia prima: `codigo`, `nombre`, categoría, unidad de medida, `es_continuo` y `stock_minimo_global`, sin color.
- Filtros por búsqueda, categoría y color (productos); sin escrituras contra `/catalog/`.
- El botón «Ajustar stock» está oculto; `ModalAjusteStock.jsx` se conserva para Auditoría.

### 7.2 Lotes (`/inventario/lotes`)

- Filtros: `local`, `material`, `estado`, `vencimiento` (`vencido` / `vigente` / `sin_fecha`).
- Columnas: número de lote, material, local, continuo, longitud inicial/actual (solo continuos), costo y moneda, fecha de ingreso, vencimiento, estado y motivo de desperdicio.
- Acciones: crear lote, entrada, consumo, marcar desperdicio (irreversible, confirmación explícita) y cambiar estado.
- El consumo se bloquea para lotes `VENCIDO` o `DESPERDICIO`.

### 7.3 Transferencias (`/inventario/transferencias`)

- Listado paginado con filtros `estado`, `local_origen`, `local_destino`, `fecha_desde` y `fecha_hasta`.
- Columnas: `codigo_guia`, ruta origen → destino, badge de estado, fecha de creación, cantidad de líneas activas y `motivo_rechazo` cuando aplica.
- **Crear / editar** (`BORRADOR`): origen y destino distintos; constructor dinámico de líneas donde cada línea lleva exactamente un `lote` o una `variante`, `cantidad > 0` y `unidad_medida`. En edición se envía el `id` de las líneas conservadas; las omitidas se desactivan. Origen, destino y código son inmutables.
- **Detalle**: código, origen/destino, estado, fechas, usuario responsable, observaciones, motivo de rechazo y tabla de líneas con cantidad enviada, cantidad recibida y estado (`PENDIENTE`, `DESPACHADA`, `RECIBIDA`, `DESVIADA`).
- **Despachar** (`BORRADOR`): confirmación explícita porque descuenta stock del origen; la guía pasa a `EN_TRANSITO`.
- **Recibir** (`EN_TRANSITO`): recepción completa (sin body) o parcial con `{ cantidades: { "<linea_id>": "12.0000" } }`. Una cantidad menor a la enviada deja la línea como `DESVIADA`.
- **Rechazar** (`EN_TRANSITO`; el servicio admite también `BORRADOR`): `motivo` obligatorio, conservado y visible en el listado y el detalle.

Ciclo de estados:

```
BORRADOR ──despachar──► EN_TRANSITO ──recibir──► RECIBIDA
    │                        │
    └──────rechazar──────────┴──rechazar──► RECHAZADA
```

### 7.4 Movimientos (`/inventario/movimientos`)

- Solo lectura, paginada.
- Filtros: local, tipo (`ENTRADA` / `SALIDA` / `TRANSFERENCIA`), material, variante, lote, rango de fechas y `ordering`.
- Muestra «Sin ítem (histórico)» cuando el registro no conserva el ítem.

### 7.5 Niveles mínimos (`/inventario/niveles-minimos`)

- Filtros por local y material/producto.
- Alta con exactamente un `material` o un `producto` y `cantidad_minima_alerta >= 0`.
- Edición de `cantidad_minima_alerta`; baja lógica con `DELETE`.
- El `400` por duplicado (mismo material/local) se muestra dentro del modal.

### 7.6 Alertas (`/inventario/alertas`)

- Lista simple sin paginación.
- Columnas: alcance (`LOCAL` / `GLOBAL`), local (`Global` cuando es `null`), tipo de ítem, ítem, disponible, mínimo y faltante.
- Filtro por local y severidad calculada en el frontend.

### 7.7 Consolidado (`/inventario/consolidado`)

- Lista simple sin paginación.
- Desglose por ítem y sucursal: disponible, reservado y total.
- Solo `admin` / `gerente`.

### 7.8 Valorización (`/inventario/valorizacion`)

- Listado paginado con filtros `local`, `material_id` y `moneda` (`USD` / `VES`).
- Columnas: local, material, cantidad disponible, costo promedio, valor total y moneda.
- Total de página calculado con aritmética decimal segura.

## 8. Reglas Técnicas

### 8.1 Catálogo de solo lectura

El inventario **no crea ni modifica** entidades de catálogo. Cualquier intento de escritura contra `/catalog/` responde `405 Method Not Allowed`; la UI no expone esos controles. Los formularios de producto que persisten en el catálogo quedan fuera del flujo operativo del inventario.

### 8.2 Trazabilidad por lote

- Cada lote pertenece a un material y un local.
- Las entradas incrementan existencias; los consumos las descuentan.
- `DESPERDICIO` solo se alcanza con la acción irreversible `marcar-desperdicio` y exige motivo.
- El cambio de estado manual nunca acepta `DESPERDICIO`.
- Materiales continuos manejan `longitud_inicial` / `longitud_actual`; los no continuos usan cantidades.

### 8.3 Flujo de transferencias

- Origen y destino deben ser locales distintos.
- Cada línea transporta exactamente un lote o una variante, nunca ambos.
- Solo las guías en `BORRADOR` se editan o despachan.
- Solo las guías en `EN_TRANSITO` se reciben o rechazan en la UI.
- El rechazo exige `motivo`.
- La recepción parcial compara cada cantidad con la enviada y el backend marca `DESVIADA` cuando hay faltante.

### 8.4 Decimales seguros (`USD` / `VES`)

- DRF envía los `DecimalField` como string (`"12.5000"`, `"45.00"`).
- La UI **nunca** usa `Number()` para sumar cantidades o montos.
- `utils/decimales.js` opera con enteros escalados mediante `BigInt`: `sumarDecimales`, `restarDecimales`, `compararDecimales`, `formatearCantidad`, `formatearMonto`.
- Los totales de valorización respetan la moneda y se muestran con dos decimales.
- Los payloads de escritura envían cantidades como string decimal, normalizando la coma a punto.

### 8.5 Manejo de errores HTTP

| Código | Comportamiento en UI |
|--------|----------------------|
| `400` | Muestra `detail` tal cual dentro del modal o formulario, sin reintento automático. |
| `403` | Muestra «No tiene permisos para esta operación» y oculta la acción. |
| `404` | Limpia el filtro inválido si aplica y recarga el listado. |
| `405` | Informa que la operación no está permitida. |

El helper `manejarErrorHttp` centraliza la normalización; `ErrorApi` conserva `status`, `codigo` y `detalle`.

## 9. Validaciones

### 9.1 Lotes

- Material y local obligatorios.
- Cantidades y longitudes mayores o iguales a 0.
- Costo no negativo.
- Motivo obligatorio al marcar desperdicio.
- Cantidad obligatoria al marcar desperdicio de materiales no continuos.

### 9.2 Transferencias

- Local de origen y destino obligatorios y distintos.
- Al menos una línea.
- Cada línea con exactamente un lote o una variante.
- `cantidad > 0`.
- `unidad_medida` obligatoria.
- Recepción: cantidad entre 0 y la cantidad enviada.
- Rechazo: motivo no vacío.

### 9.3 Niveles mínimos

- Exactamente un material o un producto.
- `cantidad_minima_alerta >= 0`.
- Material + local únicos por restricción de backend.

## 10. Notificaciones y UX

- Avisos globales con `useAviso`: tonos `info`, `exito`, `alerta` y `peligro`.
- Confirmaciones explícitas para acciones destructivas o con impacto en stock (desperdicio, despacho, rechazo).
- Badges semánticos para estados de lote, guía, severidad de alerta y nivel de stock.
- Estados de tabla homogéneos: cargando, error con reintento, vacío y contenido.
- Paginación de 20 registros con página segura tras cambios de filtro.
- Acciones deshabilitadas u ocultas según RBAC y según el estado del registro.

## 11. Verificación

- `npm --prefix frontend run lint` (`oxlint`): 0 errores; únicamente avisos preexistentes de React Compiler en `ModalProducto.jsx` y `ModalAjusteStock.jsx`.
- `npm --prefix frontend run build` (`vite build`): compilación correcta, 0 errores.
- Rutas verificadas: las 8 subvistas responden y la subnavegación refleja la matriz RBAC.
- Sin enlaces muertos ni marcadores de posición en esta documentación.

## 12. Referencias

- **Rama**: `feature/modulo-productos`
- **Stack**: React 19 + JavaScript + Vite + Tailwind CSS v4
- **Backend**: Django REST Framework bajo `/api/v1`
- **Convenciones**: Conventional Commits, lógica de negocio en `services.py`
- **Documentación relacionada**: `docs/ddl/06b.4-inventario.md`, `docs/neon.md`, `contexto.md`

---

**Fecha de actualización**: 3 de diciembre de 2026
**Versión**: 2.0
**Autor**: Equipo de Desarrollo Frontend
