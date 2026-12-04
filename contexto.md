# contexto.md — Integración Frontend Inventario (`feature/modulo-productos`, PR #16)

> **Archivo de respaldo y relevo (Antigravity <-> OpenCode).**
> Fuente de verdad técnica del backend: `instrucciones-frontend-inventario.md`.
> Si se agota la cuota de esta sesión, leer este archivo e `instrucciones-frontend-inventario.md` y continuar exactamente desde el siguiente paso pendiente `[ ]`.

---

## 1. Reglas críticas de trabajo y sincronización

1. **Git:** NO ejecutar `git pull` desde `develop` ni mezclar ramas externas. Trabajar únicamente sobre archivos locales de `frontend/`.
2. **Ejecución estricta paso a paso:** 5 pasos secuenciales. Ejecutar **un solo paso por turno**, actualizar `[x]` y la **Bitácora de Avance** en este archivo, y detenerse esperando confirmación antes del siguiente paso.
3. **Alcance y preservación:**
   - Reutilizar el cliente HTTP (`frontend/src/services/http.js`) y contexto de autenticación (`frontend/src/hooks/useAuth.js`) existentes.
   - Conservar `frontend/src/features/inventario/components/ModalAjusteStock.jsx` en el repositorio (aunque oculto de Inventario) para su reutilización futura en **Auditoría**.

---

## 2. Decisiones de revisión UI (filtradas con el equipo)

### SÍ aplicar (ejecutado en Paso 1)
1. **Botón y Modal "Ajustar stock":** Ocultado/removido de `InventarioPage.jsx` tanto en *Productos* como en *Materia prima*, conservando `ModalAjusteStock.jsx` intacto para Auditoría.
2. **Modal de creación/edición de ítem (`ModalProducto.jsx`):**
   - `color` y `descripcion` son campos opcionales (sin validación obligatoria ni bordes rojos al quedar vacíos).
   - Preselección automática del tipo de ítem según la pestaña activa (`PRODUCTO` -> *Producto terminado* desde *Productos*, `MATERIAL` -> *Materia prima* desde *Materia prima*), conservando el mismo modal compartido.
3. **Barra de búsqueda y filtros (`FiltrosInventario.jsx`):**
   - Etiqueta `<label>` visible (`"Buscar"`) encima del input de búsqueda, igual que *Categoría* y *Color*.
   - Alineación vertical y horizontal de todos los controles dentro de la fila (`h-9` + `items-end`).

### NO aplicar (descartados explícitamente)
- NO modificar la dirección nativa hacia arriba en la que abren los `<select>` del modal.
- NO mover la barra de filtros flotante dentro de la cabecera de la tabla; mantenerla en su contenedor actual.

---

## 3. Reglas transversales del contrato backend

1. **Lo que NO existe (eliminar/evitar a partir de Paso 2-3):**
   - NO consumir `/api/v1/inventory/items/`.
   - NO hacer ajuste manual de stock por producto.
   - NO enviar `POST`, `PUT`, `PATCH` ni `DELETE` a `/api/v1/catalog/` (es 100% solo lectura; escritura devuelve `405`).
   - NO asumir `precio`, `valor_stock` ni `unidad_medida` en `Producto`; el stock de producto vive por variante (`VarianteProducto`).
   - NO asumir `color` en `Material`.
   - NO enviar `PUT`, `PATCH` genérico ni `DELETE` sobre `lotes` (`405`).
   - NO enviar `DELETE` sobre `guias-transferencia`.
2. **Convenciones de API:**
   - Prefijos: `/api/v1/inventory/` y `/api/v1/catalog/` (cliente `http` en `frontend/src/services/http.js` ya tiene `baseURL: /api/v1` e interceptor JWT Bearer + refresh).
   - Paginación por defecto: 20 elementos (`{ count, next, previous, results }`).
   - **Excepciones sin paginación (devuelven lista simple):** `/api/v1/inventory/alertas-stock/` y `/api/v1/inventory/stocks/consolidado/`.
   - Fechas: ISO 8601 (`YYYY-MM-DD` en filtros).
   - Decimales: se reciben y envían como `string` (ej. `"12.5000"`, `"2.50"`); no convertir a `Number` para cálculos monetarios sin precisión decimal.
3. **Multi-local, Resolución de Locales y RBAC:**
   - Mostrar siempre lo que devuelva la API sin inferir alcance local.
   - **Inspección de `frontend/src/` realizada:**
     - `frontend/src/hooks/useAuth.js` guarda `usuario` con `{ id, nombre_usuario, correo, nombre, apellido, rol, local, local_info, es_global, activo }` (espejo de `GET /api/v1/core/perfil/`).
     - En `frontend/src/` aún no existe un servicio global de locales; en `backend/apps/core/urls.py` existe `GET /api/v1/core/locales/` (`LocalViewSet`), pero según la estrategia de respaldo: consultar `/core/locales/` si está disponible/permitido y, si no existe o falla/no hay servicio maestro, poblar los selectores extrayendo los pares únicos `{ local, local_codigo }` de `/lotes/`, `/guias-transferencia/` y `/niveles-minimos/` (además de `usuario.local` / `usuario.local_info`), e incluir un input numérico de respaldo para `local_destino` en Transferencias por si un usuario global envía a una sucursal sin movimientos previos.
   - **Roles:** `admin`, `gerente`, `operario`, `vendedor`.
   - **Matriz RBAC:**
     - `vendedor`: solo lectura en Lotes, Transferencias, Stock, Niveles mínimos, Alertas y Catálogo (ocultar botones de crear, editar, consumo, desperdicio, despacho, recepción o rechazo). Sin acceso a `Movimientos` (`403`), ni a `Consolidado` / `Valorización` (solo `admin` y `gerente`).
     - `operario`: puede operar Lotes (entrada/consumo), Transferencias (crear/editar/despachar/recibir/rechazar) y ver Movimientos/Niveles mínimos/Alertas/Catálogo; NO administra desperdicio/estado de lotes ni niveles mínimos ni ve Consolidado/Valorización.
     - `admin` / `gerente`: acceso total incluyendo desperdicio, cambio de estado de lotes, CRUD niveles mínimos, Consolidado y Valorización.
4. **Manejo de errores HTTP:**
   - `400`: mostrar `detail` tal cual en UI sin reintentar automáticamente.
   - `403`: mostrar `"No tiene permisos para esta operación"` y ocultar la acción.
   - `404`: limpiar filtro inválido si aplica y recargar.
   - `405`: operación no permitida.

---

## 4. Plan Maestro en 5 Pasos

- [x] **Paso 1 — Limpieza UI filtrada:**
  - Ocultar `Ajustar stock` en Productos y Materia prima conservando `ModalAjusteStock.jsx` para Auditoría.
  - Hacer opcionales `color` y `descripcion` en `ModalProducto.jsx` (sin asterisco `*`, sin validación obligatoria ni bordes rojos al quedar vacíos).
  - Preseleccionar automáticamente el tipo de ítem según pestaña activa (`PRODUCTO` / `MATERIAL`) con `key` por pestaña en `InventarioPage.jsx`.
  - Añadir `<label>` visible (`"Buscar"`) encima del input de búsqueda y alinear controles vertical y horizontalmente en `FiltrosInventario.jsx` sin mover la barra flotante ni alterar la dirección de `<select>` en el modal.
- [x] **Paso 2 — Capa de servicios API:**
  - Mapear en `frontend/src/` (reutilizando `services/http.js` y `hooks/useAuth.js`) todos los endpoints `GET` de `/api/v1/catalog/` (`/categorias/`, `/subcategorias/`, `/unidades-medida/`, `/tallas/`, `/materiales/`, `/productos/`, `/variantes/`, `/servicios/`) y todos los endpoints de `/api/v1/inventory/` (`/lotes/`, `/guias-transferencia/`, `/movimientos/`, `/niveles-minimos/`, `/alertas-stock/`, `/stocks/consolidado/`, `/valorizacion/`), con paginación de 20, decimales como `string`, resolución de locales, helpers RBAC y manejo de errores `400`/`403`/`404`/`405`.
- [x] **Paso 3 — Catálogo solo lectura y Pantalla Lotes (`/inventario/lotes`):**
  - Adaptar vista principal de Inventario: pestaña *Productos* conectada a `/catalog/productos/` y `/catalog/variantes/` mostrando stock/datos por `VarianteProducto` (`sku`, `talla`, `color`, `codigo_barras`), y pestaña *Materia prima* conectada a `/catalog/materiales/` (`codigo`, `nombre`, `categoria`, `unidad_medida`, `es_continuo`, `stock_minimo_global`, sin `color`), sin escrituras contra `/catalog/`.
  - Crear `/inventario/lotes`: listado paginado (20/pág) con filtros (`local`, `material`, `estado`, `vencimiento`: `vencido`/`vigente`/`sin_fecha`), columnas (`numero_lote`, `material_codigo` + `material_nombre`, `local_codigo`, `es_continuo`, `longitud_inicial`/`longitud_actual` solo si `es_continuo`, `costo_unitario` + `moneda`, `fecha_ingreso`, `fecha_vencimiento`/`es_vencido`, `estado`, `motivo_desperdicio` si `DESPERDICIO`), y acciones según rol:
    - Crear lote (`POST /lotes/`)
    - Entrada (`POST /lotes/{id}/entrada/`)
    - Consumo (`POST /lotes/{id}/consumo/`, bloqueado si `VENCIDO` o `DESPERDICIO`)
    - Marcar desperdicio (`POST /lotes/{id}/marcar-desperdicio/` con `motivo` obligatorio, `cantidad` obligatoria si `!es_continuo` y modal de confirmación explícita porque es irreversible y descuenta stock; solo `admin`/`gerente`)
    - Cambiar estado (`PATCH /lotes/{id}/estado/` con `DISPONIBLE`, `CONSIGNADO`, `EN_TRANSITO`, `RESERVADO`, `DANADO`, `VENCIDO`; nunca `DESPERDICIO`; solo `admin`/`gerente`).
- [x] **Paso 4 — Vistas de Control, Alertas y Reportes:**
  - `/inventario/niveles-minimos`: filtros (`local`, `material`, `producto`), alta `POST` (exactamente uno de `material` o `producto`, `cantidad_minima_alerta >= 0`), edición `PATCH` de `cantidad_minima_alerta`, baja lógica `DELETE` (solo `admin`/`gerente`).
  - `/inventario/alertas`: lista sin paginación (`GET /alertas-stock/?local=`), columnas `alcance` (`LOCAL`/`GLOBAL`), `local` (`null` en `GLOBAL`), `tipo_item` (`MATERIAL`/`PRODUCTO`), `item`, `cantidad_disponible`, `cantidad_minima` y `faltante` (`cantidad_minima - cantidad_disponible`).
  - `/inventario/movimientos`: solo lectura (`admin`, `gerente`, `operario`), filtros (`local`, `tipo`: `ENTRADA`/`SALIDA`/`TRANSFERENCIA`, `ordering=creado_en` o `-creado_en`), mostrar `"Sin ítem (histórico)"` cuando `tipo_item` o ítem sea `null`.
  - `/inventario/consolidado`: solo `admin`/`gerente`, lista sin paginación (`tipo`, `item_codigo`, `item_nombre`, `cantidad_total`, `cantidad_reservada_total`).
  - `/inventario/valorizacion`: solo `admin`/`gerente`, paginada (`local`, `material_id`, `material`, `cantidad_disponible`, `costo_promedio`, `valor_total`, `moneda: "USD"`), mostrando suma de `valor_total` en USD.
- [ ] **Paso 5 — Pantalla Transferencias (`/inventario/transferencias`) y Cierre:**
  - Listado paginado con filtros (`estado`: `BORRADOR`/`EN_TRANSITO`/`RECIBIDA`/`RECHAZADA`, `local_origen`, `local_destino`, `local`, `fecha_desde`, `fecha_hasta`) y columnas (`codigo_guia`, origen, destino, `estado_nombre`, `creado_en`, cantidad de `lineas` activas, `motivo_rechazo` si aplica).
  - Crear / Editar en `BORRADOR` (`PUT`/`PATCH`): `local_origen !== local_destino`, cada línea con exactamente `lote` o `variante` (no ambos), `cantidad > 0`, `unidad_medida` obligatoria; en edición enviar `id` de líneas conservadas (omitidas se desactivan), origen/destino/código inmutables.
  - Despachar (`POST .../despachar/`): sin body, solo en `BORRADOR`, con modal de confirmación (descuenta stock en origen -> `EN_TRANSITO`).
  - Recibir (`POST .../recibir/`): desde `EN_TRANSITO`, recepción completa `{}` o parcial `{ cantidades: { "<linea_id>": "12.0000" } }`, mostrando `cantidad_recibida` y estado `DESVIADA` si recibió menos de lo enviado.
  - Rechazar (`POST .../rechazar/`): `{ motivo }` obligatorio (en `BORRADOR` o `EN_TRANSITO`), mostrando y conservando `motivo_rechazo`.
  - Navegación/menú limpio hacia todas las subvistas de Inventario según RBAC, verificación de los 17 puntos del checklist de `instrucciones-frontend-inventario.md` y ejecución de `npm run build` dentro de `frontend/`.

---

## 5. Bitácora de Avance

### Paso 1 — Completado ✅
**Archivos modificados:**
- `frontend/src/features/inventario/pages/InventarioPage.jsx`
  - Ocultado el botón `"Ajustar stock"` de la cabecera y eliminado el montaje de `ModalAjusteStock` (el archivo `ModalAjusteStock.jsx` permanece intacto en el repositorio para Auditoría).
  - Agregada prop `key` en `<ModalProducto>` al abrir para garantizar la preselección automática del tipo de ítem (`PRODUCTO` / `MATERIAL`) según la pestaña activa.
- `frontend/src/features/inventario/components/ModalProducto.jsx`
  - Vueltos opcionales `descripcion` y `color` en el esquema Zod (sin `min(...)` obligatorio ni asterisco `<Requerido />` ni atributo `required`), evitando bordes rojos de error cuando quedan vacíos.
  - Conservado el modal compartido con `tipoInicial` preseleccionado desde la pestaña activa.
- `frontend/src/features/inventario/components/FiltrosInventario.jsx`
  - Agregada etiqueta `<label htmlFor={idBusqueda}>Buscar</label>` visible encima del input de búsqueda, igualando el estilo de *Categoría* y *Color*.
  - Alineados vertical y horizontalmente todos los controles (`h-9` + `items-end`) dentro del mismo contenedor flotante actual.
- `frontend/src/features/inventario/components/ColorDot.jsx`
  - Manejo seguro cuando `nombre` está vacío (`"—"` sin punto de color).
- `frontend/src/features/inventario/components/TablaInventario.jsx`
  - Respaldo visual `"—"` cuando `item.descripcion` está vacío.
- `frontend/src/features/inventario/api/mockData.js`
  - Filtrado de valores vacíos en `categoriasUnicas()` y `coloresUnicos()` para evitar opciones en blanco en los selectores.
- `frontend/src/features/inventario/hooks/useInventario.js`
  - Manejo seguro de `descripcion` vacía en el filtro de búsqueda y en los mensajes toast de creación/edición/eliminación.

**Verificación tras Paso 1:**
- `npm --prefix frontend run lint` (`oxlint`): `0` errores (`2` avisos preexistentes de React Compiler por `watch()` de React Hook Form).
- `npm --prefix frontend run build` (`vite build`): `274` módulos transformados, `0` errores (`InventarioPage`: `33.15 kB`).

### Paso 2 — Completado ✅

**Archivos creados:**
- `frontend/src/services/errores.js`
  - `ErrorApi` con `status`, `codigo`, `detalle`, `datos` y `causa`.
  - `normalizarErrorApi()` / `peticion()`: `400` conserva el `detail` del backend; `403` → `"No tiene permisos para esta operación"`; `404` → recurso inexistente; `405` → `"Operación no permitida."`; sin respuesta → error de conexión.
  - `manejarErrorHttp()` con callbacks `al400` / `al403` / `al404` / `al405` / `alError` y `accionRecomendada()` (mostrar, ocultar acción, limpiar filtro, deshabilitar). No reintenta automáticamente.
- `frontend/src/utils/paginacion.js`
  - `TAMANO_PAGINA = 20`, `parametrosPagina()` (`page`, `page_size`).
  - `normalizarPagina()` (`count`, `next`, `previous`, `results`, `pagina`, `totalPaginas`, `tieneSiguiente`, `tieneAnterior`) y `extraerResultados()` para listas sin paginar.
- `frontend/src/utils/consulta.js`
  - `limpiarParametros()`: descarta `""`, `null` y `undefined` sin perder `0`/`false`.
- `frontend/src/utils/decimales.js`
  - `sumarDecimales()`, `redondearDecimal()`, `sumarCantidades()` y `esDecimalString()` con `BigInt` escalado; no se usa `Number()` para montos.
- `frontend/src/utils/rbac.js`
  - `ROLES`, `ACCIONES`, `puede()`, `permisosDe()`, `accionesDe()`, `esAdminOGerente()` y `esSoloLectura()` con la matriz acordada:
    - `vendedor`: lectura de Catálogo, Lotes, Transferencias, Stock, Niveles mínimos y Alertas (sin Movimientos ni Consolidado/Valorización).
    - `operario`: Lotes (crear/entrada/consumo), Transferencias (crear/editar/despachar/recibir/rechazar), Movimientos, Niveles mínimos y Alertas; sin desperdicio/estado ni Consolidado/Valorización.
    - `admin` / `gerente`: todas las acciones.
- `frontend/src/hooks/usePermisos.js`
  - Hook sobre `useAuth` que expone `{ rol, puede, ACCIONES, esAdminOGerente, esSoloLectura, … }`.
- `frontend/src/services/locales.js`
  - `resolverLocales()`: local del usuario (`local` / `local_info`) + maestro `GET /core/locales/` si está disponible + extracción de pares únicos `{ id, codigo, nombre }` desde `/inventory/lotes/`, `/inventory/guias-transferencia/` y `/inventory/niveles-minimos/` como respaldo.
  - `extraerLocalesDeRegistros()`, `etiquetaLocal()`, `opcionesLocales()` (`{ valor, etiqueta }`), `invalidarCacheLocales()`.
- `frontend/src/features/catalogo/api/catalogoService.js`
  - Capa **solo `GET`** para `/catalog/categorias/`, `/subcategorias/`, `/unidades-medida/`, `/tallas/`, `/materiales/`, `/productos/`, `/variantes/` y `/servicios/`.
  - Wrappers paginados (`listarCategorias()`, `listarMateriales()`, `listarVariantes()`, etc.) y `cargarCatalogosBase()` para los selectores.
- `frontend/src/features/inventario/api/inventarioService.js` (reescrito)
  - Lotes: `listarLotes`, `obtenerLote`, `crearLote`, `registrarEntradaLote`, `registrarConsumoLote`, `marcarDesperdicioLote` y `cambiarEstadoLote` (`PATCH …/estado/`, nunca `DESPERDICIO`).
  - Guías: `listarGuiasTransferencia`, `obtenerGuiaTransferencia`, `crearGuiaTransferencia`, `actualizarGuiaTransferencia` (`PUT`/`PATCH`), `despacharGuiaTransferencia`, `recibirGuiaTransferencia` (completa o `{ cantidades }`) y `rechazarGuiaTransferencia` (sin `DELETE`).
  - `listarMovimientos` (solo lectura, `ordering` por defecto `-creado_en`).
  - `listarNivelesMinimos`, `crearNivelMinimo`, `actualizarNivelMinimo`, `eliminarNivelMinimo`.
  - `listarAlertasStock` y `listarStocksConsolidado` devuelven **lista simple** (sin paginación).
  - `listarValorizacion` paginada y `totalValorizacionUSD()` con suma decimal segura.
  - Cantidades y montos se envían como `string`; validaciones locales de guía (origen ≠ destino, línea con exactamente `lote` o `variante`, `cantidad > 0`, `unidad_medida` obligatoria), desperdicio (`motivo` obligatorio) y niveles mínimos (exactamente un `material` o `producto`).

**Archivos modificados:**
- `frontend/src/features/inventario/api/inventarioLegacyService.js` (renombrado desde `inventarioService.js`)
  - Eliminadas todas las referencias a `/inventory/items/` y al ajuste manual de stock (`/ajustar-stock/`).
  - Queda solo como compatibilidad mock temporal para `InventarioPage` hasta el Paso 3; no ejecuta HTTP.
- `frontend/src/features/inventario/hooks/useInventario.js`
  - Importa `inventarioLegacyService`; eliminados `abrirAjuste`, `ajustarStock` y el estado de modal `"ajuste"`.
- `frontend/src/features/inventario/api/mockData.js`
  - Comentario actualizado para indicar que solo lo usa el servicio legacy.

**Verificación tras Paso 2:**
- `node --check` sobre los 11 archivos JS nuevos/reescritos: sin errores de sintaxis.
- Smoke build SSR de la capa de servicios (16 módulos, importando catálogo, inventario, locales, RBAC, paginación, decimales y errores): sin errores de resolución.
- Pruebas de lógica ejecutadas (22 comprobaciones): suma decimal `0.1 + 0.2 = "0.30"`, paginación DRF, proyección `page`, RBAC por rol, mensajes `400/403/405`, totales de valorización y resolución de locales: todas OK.
- `npm --prefix frontend run lint` (`oxlint`): `0` errores (`2` avisos preexistentes de React Compiler por `watch()` de React Hook Form).
- `npm --prefix frontend run build` (`vite build`): `274` módulos transformados, `0` errores (`InventarioPage`: `32.34 kB`).

### Paso 3 — Completado ✅

**Archivos creados:**
- `frontend/src/features/inventario/pages/LotesPage.jsx`
  - Pantalla `/inventario/lotes` con cabecera, navegación, filtros, tabla y modales de acciones.
- `frontend/src/features/inventario/hooks/useLotes.js`
  - Listado paginado (`listarLotes`), filtros (`local`, `material`, `estado`, `vencimiento`), recarga por versión, resolución de locales y carga completa de materiales para los selectores.
  - Acciones: `crear`, `registrarEntrada`, `registrarConsumo`, `marcarDesperdicio`, `cambiarEstado`; cierre del modal y recarga solo cuando la operación responde OK. Manejo de `400`/`403`/`404`/`405` sin reintentos.
- `frontend/src/features/inventario/components/NavegacionInventario.jsx`
  - Subnavegación de Inventario (Catálogo y Lotes activos; Transferencias, Movimientos, Niveles mínimos, Alertas, Consolidado y Valorización marcados como «Pronto»), filtrada por RBAC.
- `frontend/src/features/inventario/components/FiltrosLotes.jsx`
  - Selectores `local`, `material`, `estado` (incluye `DESPERDICIO` solo como filtro de lectura) y `vencimiento` (`vencido`/`vigente`/`sin_fecha`), más «Limpiar filtros».
- `frontend/src/features/inventario/components/TablaLotes.jsx`
  - Columnas: `numero_lote`, `material_codigo` + `material_nombre`, `local_codigo`, `es_continuo`, `longitud_inicial`/`longitud_actual` (solo continuos), `costo_unitario` + `moneda`, `fecha_ingreso`, `fecha_vencimiento` + badge `es_vencido`, `estado` y `motivo_desperdicio` (solo con estado `DESPERDICIO`).
  - Acciones visibles según rol; Consumo deshabilitado en `VENCIDO`/`DESPERDICIO`; Desperdicio/Estado ocultos en `DESPERDICIO`.
- `frontend/src/features/inventario/components/TablaCatalogoProductos.jsx`
  - Productos del catálogo con desglose por `VarianteProducto` (`sku`, `talla`, `color`, `codigo_barras`); sin `precio`, `valor_stock` ni `unidad_medida` en el padre.
- `frontend/src/features/inventario/components/TablaCatalogoMateriales.jsx`
  - Materiales con `codigo`, `nombre`, `categoria`, `unidad_medida`, `es_continuo` y `stock_minimo_global`; sin columna `color`.
- `frontend/src/features/inventario/components/PaginacionSimple.jsx`
  - Controles ← / → reutilizados por catálogo y lotes.
- `frontend/src/features/inventario/components/BadgeEstadoLote.jsx`
  - Colores semánticos por estado, con `DESPERDICIO` destacado en rojo.
- `frontend/src/features/inventario/components/ModalLote.jsx`
  - `POST /inventory/lotes/`: `material`, `local`, `numero_lote`, `cantidad`, `costo_unitario`, `moneda` (`USD`/`VES`), `fecha_vencimiento` opcional y `origen` (`DIRECTA`/`COMPRA`/`TRANSFERENCIA`/`DEVOLUCION`).
- `frontend/src/features/inventario/components/ModalEntradaLote.jsx`
  - `POST /inventory/lotes/{id}/entrada/`: `cantidad`, `referencia`, `origen`.
- `frontend/src/features/inventario/components/ModalConsumoLote.jsx`
  - `POST /inventory/lotes/{id}/consumo/`: `cantidad`, `referencia`; salvaguarda si el lote está `VENCIDO` o en `DESPERDICIO`.
- `frontend/src/features/inventario/components/ModalDesperdicioLote.jsx`
  - `POST /inventory/lotes/{id}/marcar-desperdicio/` en dos pasos (formulario → confirmación explícita irreversible con descuento de stock). `motivo` obligatorio; `cantidad` obligatoria si `!es_continuo` y opcional si es continuo (vacío = todo el remanente).
- `frontend/src/features/inventario/components/ModalEstadoLote.jsx`
  - `PATCH /inventory/lotes/{id}/estado/` con `DISPONIBLE`, `CONSIGNADO`, `EN_TRANSITO`, `RESERVADO`, `DANADO` o `VENCIDO`; nunca `DESPERDICIO`.
- `frontend/src/features/inventario/utils/lotes.js`
  - Opciones de origen/estado y etiquetas seguras para lotes (`material_codigo`, `material_nombre`, `es_continuo`).

**Archivos modificados:**
- `frontend/src/features/inventario/pages/InventarioPage.jsx`
  - Reescrita como catálogo de solo lectura: pestañas *Productos* (`/catalog/productos/` + `/catalog/variantes/`) y *Materia prima* (`/catalog/materiales/`).
  - Eliminados el botón de alta, `ModalProducto` y `ModalConfirmacion` de esta página (no hay POST/PUT/PATCH/DELETE contra `/catalog/`).
  - Añadida `NavegacionInventario` y botón «Actualizar» de recarga.
- `frontend/src/features/inventario/hooks/useInventario.js`
  - Reescrito sin `inventarioLegacyService` ni `mockData`: carga todas las páginas de productos, variantes y materiales, normaliza categorías/unidades/tallas, agrupa variantes por producto y filtra en memoria por búsqueda, categoría y color de variante.
- `frontend/src/features/inventario/components/FiltrosInventario.jsx`
  - Conserva la etiqueta visible «Buscar» y la alineación del Paso 1; `Color` ahora es opcional (`mostrarColor`) y la casilla «Solo sin stock» quedó desactivada en el catálogo de solo lectura.
- `frontend/src/features/inventario/api/inventarioService.js`
  - Añadidos `ORIGENES_LOTE` y `ESTADOS_CAMBIO_LOTE`; `crearLote` convierte `cantidad` a string decimal junto a las longitudes y el costo.
- `frontend/src/app/router.jsx`
  - Nueva ruta `/inventario/lotes` con carga diferida de `LotesPage`.
- `frontend/src/app/layout/Sidebar.jsx`
  - El módulo Inventario ahora también aparece para el rol `vendedor` (acceso de solo lectura), coherente con la matriz RBAC de Catálogo/Lotes.

**Archivos eliminados:**
- `frontend/src/features/inventario/api/inventarioLegacyService.js` (ya sin referencias; usaba el modelo plano y `mockData`).
- `frontend/src/features/inventario/api/mockData.js` (solo lo consumía el servicio legacy).

**Notas de alcance:**
- `ModalAjusteStock.jsx` permanece intacto para Auditoría (no se monta desde Inventario).
- `ModalProducto.jsx` se conserva en el repositorio, pero ya no se monta desde `InventarioPage`; no ejecuta HTTP.
- No se envía `PUT`/`PATCH` genérico ni `DELETE` sobre `/inventory/lotes/`; el único `PATCH` es `…/estado/`.
- Las subvistas de Inventario aún no implementadas se muestran como «Pronto» con aviso, evitando rutas rotas hasta los Pasos 4 y 5.

**Verificación tras Paso 3:**
- `npm --prefix frontend run lint` (`oxlint`): `0` errores (`2` avisos preexistentes de React Compiler en `ModalProducto` y `ModalAjusteStock`).
- `npm --prefix frontend run build` (`vite build`): `289` módulos transformados, `0` errores (`InventarioPage`: `15.31 kB`, `LotesPage`: `34.48 kB`).

### Paso 4 — Completado ✅

**Archivos creados:**
- `frontend/src/utils/decimales.js` (ampliado): `restarDecimales()`, `compararDecimales()`, `formatearDecimal()`, `formatearCantidad()` y `formatearMonto()` con aritmética `BigInt` escalada; ningún monto pasa por `Number()`.
- `frontend/src/features/inventario/utils/presentacion.js`
  - Lectura tolerante de ítems, locales, lotes, usuarios, fechas y monedas en respuestas DRF planas o anidadas.
- `frontend/src/features/inventario/utils/relaciones.js`
  - `idRelacion()` / `objetoRelacion()` para ForeignKeys que llegan como id, objeto o `*_id`.
- `frontend/src/features/inventario/utils/alertas.js`
  - `severidadAlerta()` (`critica` / `alta` / `media` / `baja`), `faltanteAlerta()` y `alcanceAlerta()` (`LOCAL` / `GLOBAL`).
- `frontend/src/features/inventario/hooks/useCatalogosInventario.js`
  - Locales con `resolverLocales()` y carga completa de `/catalog/materiales/` para los filtros; `cargarTodosLosMateriales()` y `etiquetaMaterial()` reutilizables.
- `frontend/src/features/inventario/hooks/useNivelesMinimos.js`
  - Listado paginado con filtros `local` / `material`; CRUD con `POST`, `PATCH` y `DELETE`; `400` de duplicado material + local mostrado con mensaje explícito.
- `frontend/src/features/inventario/hooks/useAlertasStock.js`
  - Lista simple sin paginación; filtro `local` en API y severidad en memoria; recarga y manejo de `404`.
- `frontend/src/features/inventario/hooks/useMovimientos.js`
  - Auditoría paginada de solo lectura con filtros `tipo_movimiento`, `local`, `material`, `variante`, `lote`, rango de fechas y `ordering`.
- `frontend/src/features/inventario/hooks/useStockConsolidado.js`
  - Lista simple sin paginación con filtros `local` / `material`.
- `frontend/src/features/inventario/hooks/useValorizacion.js`
  - Listado paginado con filtros `local`, `material_id` y `moneda` (`USD` / `VES`); total de página calculado con `totalValorizacion()`.
- `frontend/src/features/inventario/components/ContenedorTabla.jsx`
  - Estados comunes de tabla: cargando, error con reintento, vacío y contenido.
- `frontend/src/features/inventario/components/SinPermisoInventario.jsx`
  - Bloqueo visual para accesos directos por URL a subvistas restringidas.
- `frontend/src/features/inventario/components/ModalNivelMinimo.jsx`
  - Alta/edición de umbrales; local y material inmutables al editar; error `400` visible dentro del modal.
- `frontend/src/features/inventario/components/FiltrosNivelesMinimos.jsx`
- `frontend/src/features/inventario/components/TablaNivelesMinimos.jsx`
  - Columnas material (`codigo` + `nombre`), local, `stock_minimo`, `stock_maximo` y `punto_reorden`; acciones solo para `admin`/`gerente`.
- `frontend/src/features/inventario/components/BadgeSeveridadAlerta.jsx`
  - Badges diferenciados por severidad (`Crítica` roja, `Alta` ámbar, `Media` azul, `Baja` verde).
- `frontend/src/features/inventario/components/FiltrosAlertas.jsx`
- `frontend/src/features/inventario/components/TablaAlertas.jsx`
  - Columnas alcance, local (`Global` si es `null`), tipo, ítem, disponible, mínimo, faltante y enlace a `/inventario/lotes`.
- `frontend/src/features/inventario/components/FiltrosMovimientos.jsx`
- `frontend/src/features/inventario/components/TablaMovimientos.jsx`
  - Columnas fecha, tipo, ítem/lote (`Sin ítem (histórico)` cuando falta), locales involucrados, cantidad, referencia y usuario.
- `frontend/src/features/inventario/components/FiltrosConsolidado.jsx`
- `frontend/src/features/inventario/components/TablaConsolidado.jsx`
  - Desglose disponible / reservado / total por sucursal; cálculos con `sumarDecimales()` / `restarDecimales()`.
- `frontend/src/features/inventario/components/FiltrosValorizacion.jsx`
- `frontend/src/features/inventario/components/TablaValorizacion.jsx`
  - Montos como string formateados con `formatearMonto()` y total de página con `totalValorizacion()`.
- `frontend/src/features/inventario/pages/NivelesMinimosPage.jsx`
- `frontend/src/features/inventario/pages/AlertasStockPage.jsx`
- `frontend/src/features/inventario/pages/MovimientosPage.jsx`
- `frontend/src/features/inventario/pages/StockConsolidadoPage.jsx`
- `frontend/src/features/inventario/pages/ValorizacionPage.jsx`

**Archivos modificados:**
- `frontend/src/features/inventario/api/inventarioService.js`
  - Añadidos `MONEDAS_VALORIZACION` y `totalValorizacion(filas, moneda)`; `totalValorizacionUSD()` queda como compatibilidad.
  - Comentarios de contrato actualizados para filtros de movimientos (material, variante, lote, fechas), alertas y consolidado.
- `frontend/src/app/router.jsx`
  - Rutas nuevas: `/inventario/niveles-minimos`, `/inventario/alertas`, `/inventario/movimientos`, `/inventario/consolidado` y `/inventario/valorizacion`, con carga diferida.
- `frontend/src/features/inventario/components/NavegacionInventario.jsx`
  - Las cinco subvistas quedan habilitadas y filtradas por RBAC; Transferencias sigue como «Pronto» hasta el Paso 5.
- `contexto.md`
  - Paso 4 marcado `[x]` y Bitácora de Avance actualizada.

**Notas de alcance:**
- Niveles mínimos tolera ambos contratos: escribe `cantidad_minima_alerta` y también los alias `stock_minimo`, `stock_maximo` y `punto_reorden`; los campos no reconocidos son ignorados por DRF.
- El filtro de UI `tipo_movimiento` se envía como `tipo` (nombre del campo en `MovimientoStock`); el filtro de severidad de alertas se calcula en el frontend.
- `Movimientos`, `Consolidado` y `Valorización` bloquean el acceso directo por URL para roles sin permiso (`403`/RBAC), además de ocultarse en la navegación.
- No se realizaron escrituras contra `/catalog/` ni contra endpoints de movimientos/consolidado/valorización.

**Verificación tras Paso 4:**
- `npm --prefix frontend run lint` (`oxlint`): `0` errores (`2` avisos preexistentes de React Compiler en `ModalProducto` y `ModalAjusteStock`).
- `npm --prefix frontend run build` (`vite build`): `318` módulos transformados, `0` errores.
- Chunks nuevos: `NivelesMinimosPage` (`13.85 kB`), `AlertasStockPage` (`7.18 kB`), `MovimientosPage` (`8.41 kB`), `StockConsolidadoPage` (`6.30 kB`) y `ValorizacionPage` (`7.19 kB`).
