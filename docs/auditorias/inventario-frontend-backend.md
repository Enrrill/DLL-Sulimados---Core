# Auditoría de integración — Inventario (Frontend vs Backend)

**Fecha:** 2026-12-02
**Backend auditado:** `main` del fork `Enrrill/DLL-Sulimados---Core` (PRs de inventario #7, #8, #9, #10 y #11 ya integrados).
**Frontend auditado:** PR #16 de `Marcelo3246/Sublimaciones`, rama `victorcarpio-2:feature/modulo-productos`, head `f0cf713`.
**Fuera de alcance:** tipografía, espaciados, colores visuales, layout y cualquier detalle de diseño (se revisan a mano). También queda fuera todo lo que no sea inventario.

---

## 1. Resumen ejecutivo

El frontend no solo tiene campos distintos: asume un recurso que el backend no expone. El servicio llama a `/api/v1/inventory/items/` para listar, crear, editar, eliminar y ajustar stock, pero ese endpoint no existe. El backend expone `stocks`, `lotes`, `movimientos`, `guias-transferencia`, `niveles-minimos`, `alertas-stock` y `valorizacion`, con una forma de datos distinta.

Conclusión: **la integración no se resuelve solo agregando campos al frontend**. Hay que decidir si el frontend se adapta a los recursos reales del backend o si el backend agrega un endpoint agregado tipo `items`. En ambos casos hay campos que hoy no existen en ninguna parte del backend (precio de venta por ítem, unidad de medida de productos, color de materiales, stock mínimo por variante).

### Veredicto por bloque

| Bloque | Veredicto | Impacto |
| --- | --- | --- |
| Endpoints CRUD de ítems | No existen (`404`) | Bloqueante |
| Ajuste de stock | No existe endpoint de ajuste | Bloqueante |
| Forma del ítem (campos) | 10 de 12 campos no coinciden, no existen o cambian de semántica | Bloqueante |
| Tipo `PRODUCTO`/`MATERIAL` | Mayúsculas vs minúsculas | Bloqueante lógico |
| Precio y valor en stock | No hay precio de venta en inventario/catálogo | Bloqueante |
| Producto vs Variante | El frontend colapsa dos entidades del backend | Alto |
| Stock mínimo | Nivel mínimo por producto/local, no por variante | Alto |
| Paginación | Backend 20, frontend pagina en cliente sobre 1 página | Alto |
| Multi-local | El frontend no envía ni muestra `local` | Alto |
| Módulos sin pantalla | Lotes, transferencias, movimientos, alertas, niveles, consolidado y valorización | Medio |

---

## 2. Fuentes auditadas

### Backend (`main` del fork)

- `backend/apps/inventory/urls.py` — rutas registradas.
- `backend/apps/inventory/models.py` — `Stock`, `Lote`, `MovimientoStock`, `GuiaTransferencia`, `LineaGuiaTransferencia`, `NivelMinimo`.
- `backend/apps/inventory/serializers/stock.py`, `catalogo.py`, `lote.py`, `valorizacion.py`, `transferencia.py`.
- `backend/apps/inventory/views_stock.py`, `views_lote.py`, `views_transferencia.py`, `views_valorizacion.py`.
- `backend/apps/inventory/services/stock.py`, `movimientos.py`, `valorizacion.py`.
- `backend/apps/inventory/permissions.py`.
- `backend/apps/catalog/models.py`, `choices.py`, `urls.py`.
- `backend/apps/pricing/models.py`, `urls.py`.
- `backend/config/settings.py` — paginación y DRF.
- `docs/tasks/tareas-grupo-backend-inventario.md`.

### Frontend (PR #16)

- `frontend/src/features/inventario/api/inventarioService.js` — contrato y llamadas HTTP.
- `frontend/src/features/inventario/hooks/useInventario.js` — estado, filtros y paginación.
- `frontend/src/features/inventario/pages/InventarioPage.jsx`.
- `frontend/src/features/inventario/components/TablaInventario.jsx`, `BadgeStock.jsx`, `FiltrosInventario.jsx`, `ModalProducto.jsx`, `ModalAjusteStock.jsx`.
- `frontend/src/features/inventario/utils/catalogos.js`.
- `frontend/src/features/inventario/api/mockData.js`.
- `docs/modulo-inventario-documentacion.md` (documento que viaja en el PR).

---

## 3. Contrato real del backend

### 3.1 Endpoints registrados

Prefijo global: `/api/v1/`. El módulo de inventario se registra en `backend/apps/inventory/urls.py:24-51`.

| Método | Ruta | Vista | Observación |
| --- | --- | --- | --- |
| GET | `/inventory/stocks/` | `StockViewSet` | Lista y detalle. Filtros: `local`, `tipo` (`material`/`producto`), `search`, `material`, `variante`. Solo lectura. |
| GET | `/inventory/stocks/{id}/` | `StockViewSet` | Detalle de un saldo. |
| GET | `/inventory/stocks/consolidado/` | `StockViewSet` | Solo usuarios `es_global`. |
| GET | `/inventory/movimientos/` | `MovimientoStockViewSet` | Solo lectura. Filtros: `local`, `tipo`. |
| GET/POST | `/inventory/lotes/` | `LoteViewSet` | Sin PUT/DELETE genéricos. |
| GET | `/inventory/lotes/{id}/` | `LoteViewSet` | Detalle. |
| POST | `/inventory/lotes/{id}/entrada/` | `LoteViewSet` | Entrada a lote existente. |
| POST | `/inventory/lotes/{id}/consumo/` | `LoteViewSet` | Consumo por medición. |
| POST | `/inventory/lotes/{id}/marcar-desperdicio/` | `LoteViewSet` | Consolida desperdicio. |
| PATCH | `/inventory/lotes/{id}/estado/` | `LoteViewSet` | Cambia estado híbrido. |
| GET/POST | `/inventory/guias-transferencia/` | `GuiaTransferenciaViewSet` | Crear guía. |
| GET | `/inventory/guias-transferencia/{id}/` | `GuiaTransferenciaViewSet` | Líneas anidadas. |
| PUT/PATCH | `/inventory/guias-transferencia/{id}/` | `GuiaTransferenciaViewSet` | Solo en `BORRADOR`. |
| POST | `/inventory/guias-transferencia/{id}/despachar/` | `GuiaTransferenciaViewSet` | Salidas en origen. |
| POST | `/inventory/guias-transferencia/{id}/recibir/` | `GuiaTransferenciaViewSet` | Entradas en destino. |
| POST | `/inventory/guias-transferencia/{id}/rechazar/` | `GuiaTransferenciaViewSet` | Revierte salidas. |
| GET/POST | `/inventory/niveles-minimos/` | `NivelMinimoViewSet` | CRUD con scope local. |
| PATCH/DELETE | `/inventory/niveles-minimos/{id}/` | `NivelMinimoViewSet` | Baja lógica. |
| GET | `/inventory/alertas-stock/` | `AlertaStockViewSet` | Ítems bajo mínimo. |
| GET | `/inventory/valorizacion/` | `ValorizacionViewSet` | Costo promedio y valor total. |
| GET | `/catalog/{categorias,subcategorias,unidades-medida,tallas,materiales,productos,variantes,servicios}/` | viewsets de catálogo | Solo lectura (`405` en escritura). |

**No existe** ningún endpoint `/inventory/items/` ni acción `ajustar-stock`.

### 3.2 Serializers y tipos de datos

DRF devuelve los `DecimalField` como string por defecto. Esto es importante para el frontend.

**`StockSerializer`** (`serializers/stock.py:11-57`):

| Campo | Tipo devuelto | Origen |
| --- | --- | --- |
| `id` | entero | `Stock.id` |
| `local` | entero | FK local |
| `local_codigo` | string | `Local.codigo` |
| `tipo_item` | string `material` / `producto` | derivado |
| `material` | entero o null | FK material |
| `variante` | entero o null | FK variante |
| `item_codigo` | string | `Material.codigo` o `VarianteProducto.sku` |
| `item_nombre` | string | `Material.nombre` o `Producto.nombre` |
| `cantidad_disponible` | string decimal | `Stock.cantidad_disponible` |
| `cantidad_reservada` | string decimal | `Stock.cantidad_reservada` |
| `creado_en` / `actualizado_en` | string ISO | marcas de tiempo |

No incluye: `descripcion`, `categoria`, `color`, `unidad_medida`, `stock_minimo`, `precio`, `valor_stock`, `activo`.

**`NivelMinimoSerializer`** (`serializers/valorizacion.py:15-39`):

`id`, `local`, `local_codigo`, `material`, `producto`, `item`, `cantidad_minima_alerta` (string decimal), `activo`, `creado_en`, `actualizado_en`.

**`ValorizacionSerializer`** (`serializers/valorizacion.py:83-94`):

`local` (código), `material_id`, `material` (nombre), `cantidad_disponible` (string), `costo_promedio` (string), `valor_total` (string), `moneda`.

**Catálogo de lectura:**

- `MaterialSerializer`: `id`, `codigo`, `nombre`, `categoria`, `categoria_nombre`, `unidad_medida`, `unidad_codigo`, `es_continuo`, `stock_minimo_global`.
- `ProductoSerializer`: `id`, `codigo`, `nombre`, `descripcion`, `subcategoria`, `subcategoria_nombre`, `tipo`.
- `VarianteProductoSerializer`: `id`, `producto`, `producto_nombre`, `talla`, `talla_codigo`, `color`, `sku`, `codigo_barras`.
- `CategoriaSerializer`: `id`, `nombre`, `tipo`.

### 3.3 Reglas de modelo relevantes

- `Stock` es por `local` y por `material` **o** `variante` (XOR), no por producto (`models.py:21-94`).
- `NivelMinimo` es por `local` y por `material` **o** `producto`, no por variante (`models.py:366-424`).
- `MovimientoStock.cantidad` debe ser **mayor que cero**; el sentido lo da `tipo` (`ENTRADA`/`SALIDA`) (`models.py:233-242`).
- `Material` no tiene color ni precio (`catalog/models.py:118-167`).
- `Producto` no tiene color, unidad de medida, stock ni precio (`catalog/models.py:170-214`).
- `VarianteProducto` tiene color, talla, SKU y código de barras, pero no precio, unidad ni stock (`catalog/models.py:217-257`).
- El precio vive en `pricing.ItemMatrizPrecios` (`precio_base`, margen, IVA), pero `backend/apps/pricing/urls.py` está vacío: no hay endpoint de precios.

---

## 4. Contrato esperado por el frontend (PR #16)

### 4.1 Forma del ítem

Definida en el encabezado de `inventarioService.js`:

```json
{
  "id": 1,
  "descripcion": "Taza personalizada 11 oz",
  "tipo": "PRODUCTO",
  "categoria": "Tazas",
  "color": "Blanco",
  "color_hex": "#E5E7EB",
  "cantidad": 28,
  "unidad_medida": "unidad",
  "stock_minimo": 5,
  "precio": "45.00",
  "valor_stock": "1260.00",
  "activo": true
}
```

### 4.2 Endpoints que llama

| Método | Ruta construida | Uso |
| --- | --- | --- |
| GET | `/api/v1/inventory/items/?tipo=PRODUCTO\|MATERIAL` | Listar |
| POST | `/api/v1/inventory/items/` | Crear |
| PATCH | `/api/v1/inventory/items/{id}/` | Editar |
| DELETE | `/api/v1/inventory/items/{id}/` | Eliminar (borrado lógico esperado) |
| POST | `/api/v1/inventory/items/{id}/ajustar-stock/` | Ajustar stock |

El `baseURL` es `/api/v1` (`frontend/src/services/http.js`), por eso las rutas completas quedan como arriba.

### 4.3 Payloads

- **Crear/editar** (`ModalProducto.jsx`): `tipo`, `descripcion`, `categoria`, `color`, `cantidad` (número), `unidad_medida` (código), `stock_minimo` (número), `precio` (string decimal), `color_hex`.
- **Ajustar stock** (`ModalAjusteStock.jsx` + `inventarioService.js`): `{ "cantidad": delta, "motivo": "..." }`, donde `delta` es positivo para entrada y negativo para salida.

### 4.4 Normalización y consumo

- `normalizarItem()` convierte `cantidad` y `stock_minimo` a número; conserva `precio` y `valor_stock` como string.
- `useInventario` llama `listarItems()` sin `tipo` y separa en cliente:
  - productos: `item.tipo !== "MATERIAL"`
  - materiales: `item.tipo === "MATERIAL"`
- Filtros y paginación (10 por página) son **en cliente** sobre lo ya cargado.
- `BadgeStock` usa `cantidad`, `stock_minimo` y `unidad_medida`.
- `TablaInventario` muestra `descripcion`, `categoria`, `color_hex`, `cantidad`, `precio` y `valor_stock`.

---

## 5. Matriz campo por campo

| Campo frontend | Origen real en backend | ¿Existe? | Tipo frontend | Tipo backend | Veredicto | Acción |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | `Stock.id` (saldo), o `Producto.id` / `VarianteProducto.id` / `Material.id` | Parcial | número | entero | Identifica cosas distintas | Definir si el ítem es variante o producto |
| `descripcion` | `Stock.item_nombre` (derivado de `Material.nombre` o `Producto.nombre`) | Nombre distinto | string | string | No llega con el nombre esperado | Mapear `item_nombre` → `descripcion` o exponer `descripcion` real |
| `tipo` | `Stock.tipo_item` (`material`/`producto`) | Sí, pero distinto | `PRODUCTO`/`MATERIAL` | `producto`/`material` | Mayúsculas y valores distintos | Normalizar en un solo enum |
| `categoria` | `Material.categoria_nombre` o `Producto.subcategoria_nombre` | No en `StockSerializer` | string (nombre) | entero + nombre | Falta en la respuesta de stock | Unir stock con catálogo o enriquecer serializer |
| `color` | `VarianteProducto.color` (solo productos) | Parcial | string | string | Material no tiene color | Definir color de materiales o hacerlo opcional |
| `color_hex` | No existe | No | string CSS | — | Derivado en frontend | Se queda en frontend |
| `cantidad` | `Stock.cantidad_disponible` | Nombre distinto | número | string decimal | Tipo convertible, nombre distinto | Mapear y convertir |
| `unidad_medida` | `Material.unidad_codigo` (solo materiales) | Parcial | string (código) | entero + código | Producto/variante no tiene unidad | Agregar unidad a producto o definir default |
| `stock_minimo` | `NivelMinimo.cantidad_minima_alerta` | Fuera del endpoint | número | string decimal | No viene con el stock | Unir con `/niveles-minimos/` o enriquecer |
| `precio` | No existe en inventario/catálogo; `pricing.ItemMatrizPrecios.precio_base` sin endpoint | No | string decimal | string decimal | Falta la fuente | Exponer precios o definir campo |
| `valor_stock` | `Valorizacion.valor_total` (solo materiales, costo promedio) | Semántica distinta | string decimal | string decimal | No es cantidad × precio de venta | Definir fórmula y fuente |
| `activo` | `Stock.activo` existe pero no se serializa | No en respuesta | boolean | boolean | Falta en la respuesta | Incluir en serializer si se usa |
| `local` | `Stock.local` + `local_codigo` | Sí (backend) | — | entero + string | El frontend no lo consume | Mostrar/filtrar por local |
| `cantidad_reservada` | `Stock.cantidad_reservada` | Sí (backend) | — | string decimal | El frontend lo ignora | Incorporar si aplica |
| `item_codigo` | `Stock.item_codigo` (código o SKU) | Sí (backend) | — | string | El frontend no lo muestra | Agregar columna/campo si aplica |
| `talla` / `codigo_barras` | `VarianteProducto.talla` / `codigo_barras` | Sí (catálogo) | — | entero / string | No representados en la tabla | Agregar si el ítem es variante |
| `es_continuo` / `stock_minimo_global` | `Material` | Sí (catálogo) | — | boolean / decimal | No usados por el frontend | Evaluar si aplican a la pantalla |

---

## 6. Matriz de endpoints

| Frontend espera | Backend tiene | Veredicto | Acción |
| --- | --- | --- | --- |
| `GET /inventory/items/` | `GET /inventory/stocks/` | `404`; forma distinta | Adaptar frontend o crear endpoint agregado |
| `POST /inventory/items/` | No hay alta de catálogo (solo lectura) ni alta de stock | `404`/`405` | Definir flujo de alta (catálogo + stock + nivel + precio) |
| `PATCH /inventory/items/{id}/` | No hay edición de catálogo ni de stock | `404`/`405` | Adaptar o crear endpoints de escritura |
| `DELETE /inventory/items/{id}/` | No hay borrado de catálogo ni de stock | `404`/`405` | Adaptar o crear borrado lógico |
| `POST /inventory/items/{id}/ajustar-stock/` | No hay ajuste directo; `movimientos` es solo lectura; lotes solo materiales | `404` | Crear endpoint de ajuste o usar lotes/transferencias |
| — | `GET /inventory/lotes/` + acciones | Existe, sin frontend | Pantalla de lotes pendiente |
| — | `GET/POST /inventory/guias-transferencia/` + acciones | Existe, sin frontend | Pantalla de transferencias pendiente |
| — | `GET /inventory/movimientos/` | Existe, sin frontend | Historial pendiente |
| — | `GET /inventory/niveles-minimos/` | Existe, sin frontend | Configuración de mínimos pendiente |
| — | `GET /inventory/alertas-stock/` | Existe, sin frontend | Alertas pendientes |
| — | `GET /inventory/valorizacion/` | Existe, sin frontend | Reporte de valorización pendiente |

---

## 7. Discrepancias de lógica

### 7.1 Producto, variante y stock son tres cosas distintas

El frontend trata un "producto" como una fila con color, cantidad, unidad y precio. El backend separa:

- `Producto`: nombre, descripción, subcategoría, tipo.
- `VarianteProducto`: producto, talla, color, SKU, código de barras.
- `Stock`: saldo por local y por variante (o material).

Consecuencia: una remera con tallas M, L y XL son tres variantes y tres saldos; el frontend las mostraría como tres filas sin columna de talla o, si se agrupa, perdería el detalle. El `id` del frontend no puede identificar a la vez producto, variante y saldo.

### 7.2 Nivel mínimo por producto, stock por variante

`NivelMinimo` se define por `Producto` o `Material` y local (`models.py:366-424`). El stock de productos se lleva por variante. Si un producto tiene varias variantes, el mínimo es del producto (se compara contra la suma de variantes en `verificar_niveles_minimos`), pero la tabla del frontend muestra un mínimo por fila. No hay una correspondencia 1:1.

### 7.3 Precio de venta vs costo promedio

El frontend calcula `valor_stock = cantidad × precio` con el precio que escribe el usuario. El backend valora inventario con `cantidad_disponible × costo_promedio` y solo para materiales (`services/valorizacion.py:174-232`). Son dos conceptos distintos: precio de venta contra costo de lote. Aunque se conecte la valorización, los números no van a coincidir con la tabla.

### 7.4 Ajuste de stock: signo y motivo

El frontend envía `{ cantidad: -3, motivo: "Venta" }`. El backend:

- `MovimientoStock.cantidad` debe ser `> 0` (`models.py:233-242`); el sentido se expresa con `tipo = ENTRADA | SALIDA`.
- No tiene campo `motivo`; tiene `referencia` (texto libre, máx. 100).
- No existe endpoint de ajuste directo. Los caminos actuales son lotes (materiales) y transferencias.

Traducción necesaria: signo → `tipo`, valor absoluto → `cantidad`, `motivo` → `referencia` (o agregar `motivo`).

### 7.5 `tipo` en mayúsculas vs minúsculas

El frontend usa `PRODUCTO`/`MATERIAL` y lo envía como query param. El backend espera `producto`/`material` en `tipo` y devuelve `tipo_item` en minúsculas (`services/stock.py:17,53-66`). Si se conecta sin normalizar, el filtro falla o los materiales se clasifican como productos.

### 7.6 Paginación

El backend pagina de 20 en 20 (`settings.py:230-233`). El frontend lee `data.results` y pagina en cliente de 10 en 10, ignorando `count` y `next`. Resultado: solo se ve la primera página del backend y el total de páginas es falso.

### 7.7 Multi-local

El frontend no envía `local`, no lo muestra y no tiene selector. El backend:

- Devuelve `local` y `local_codigo` en cada stock.
- Para usuarios globales, un mismo material aparece una vez por local.
- `NivelMinimo` exige `local` para crear.
- El alcance por usuario se resuelve en `permissions.py:106-138`.

Sin manejo de local, un usuario global verá filas duplicadas y no podrá distinguir sucursal.

### 7.8 Búsqueda y filtros

El backend soporta `search`, `tipo`, `local`, `material` y `variante` en `/inventory/stocks/`. El frontend carga todo y filtra en cliente por `descripcion`, `categoria`, `color` y `cantidad`. Al no haber paginación real, el filtrado solo cubre lo cargado.

### 7.9 Borrado lógico

El frontend espera `DELETE /items/{id}/` con borrado lógico. El backend no expone borrado de stock ni de catálogo; los viewsets de catálogo son solo lectura (`http_method_names = ["get", "head", "options"]`).

### 7.10 Unidad de medida de productos

El frontend exige `unidad_medida` para todos los ítems. En backend, la unidad está en `Material`; ni `Producto` ni `VarianteProducto` la tienen. Para productos no hay de dónde tomarla.

### 7.11 Color de materiales

El frontend exige `color` también para materia prima. `Material` no tiene campo de color; solo `VarianteProducto` lo tiene.

### 7.12 Categoría

El frontend usa una lista fija de categorías (`utils/catalogos.js`: Tazas, Prendas, etc.). El backend modela `Categoria`/`Subcategoria` con FK e ids. El frontend envía el nombre; el backend necesitaría el id. Además, para productos la categoría cuelga de `Producto.subcategoria`, no de la variante.

---

## 8. Módulos de inventario sin contraparte frontend

| Módulo | Endpoints | Campos principales | Estado frontend |
| --- | --- | --- | --- |
| Lotes (RF-18, 19, 20, 22) | `/inventory/lotes/`, `entrada/`, `consumo/`, `marcar-desperdicio/`, `estado/` | `material`, `local`, `numero_lote`, `longitud_inicial/actual`, `costo_unitario`, `moneda`, `fechas`, `es_vencido`, `estado`, `motivo_desperdicio`, `activo` | No existe |
| Transferencias (RF-21) | `/inventory/guias-transferencia/`, `despachar/`, `recibir/`, `rechazar/` | `codigo_guia`, `local_origen/destino`, `estado`, `lineas` (`lote`/`variante`, `cantidad`, `unidad_medida`, `estado`) | No existe (el PR lo declara pendiente) |
| Movimientos (RF-16) | `/inventory/movimientos/` | `tipo`, `local`, `cantidad`, `referencia`, `creado_en` | No existe |
| Niveles mínimos (RF-24) | `/inventory/niveles-minimos/` | `local`, `material`/`producto`, `cantidad_minima_alerta`, `activo` | No existe; el frontend solo escribe `stock_minimo` en el formulario |
| Alertas de stock (RF-24) | `/inventory/alertas-stock/` | `alcance`, `local`, `tipo_item`, `item_id`, `item`, `cantidad_disponible`, `cantidad_minima` | No existe |
| Consolidado (RF-16) | `/inventory/stocks/consolidado/` | `tipo`, `item_codigo`, `item_nombre`, `cantidad_total`, `cantidad_reservada_total` | No existe |
| Valorización (RF-23) | `/inventory/valorizacion/` | `local`, `material_id`, `material`, `cantidad_disponible`, `costo_promedio`, `valor_total`, `moneda` | No existe |
| Catálogo de lectura (RF-17) | `/catalog/...` | categorías, subcategorías, unidades, tallas, materiales, productos, variantes, servicios | El frontend usa catálogos fijos en `utils/catalogos.js` |

---

## 9. Acciones priorizadas

### 9.1 Frontend (obligatorio para conectar)

1. **Reemplazar el contrato `items`** por los recursos reales (`stocks` + `catalog` + `niveles-minimos`) o acordar que el backend cree `items`.
2. **Definir la granularidad de la fila**: variante (recomendado para stock) o producto agregado. Agregar talla/SKU si es variante.
3. **Mapear la respuesta real** en `normalizarItem`: `item_nombre` → `descripcion`, `cantidad_disponible` → `cantidad`, `tipo_item` → `tipo`.
4. **Unificar el enum de tipo** en minúsculas o mapear en el servicio.
5. **Resolver `stock_minimo`**: unir con `/niveles-minimos/` y decidir si es por producto o por variante.
6. **Resolver `precio` y `valor_stock`**: no inventarlos en cliente; definir fuente (matriz de precios o campo nuevo).
7. **Agregar manejo de `local`**: selector/filtro y envío del parámetro; mostrar `local_codigo` cuando el usuario sea global.
8. **Usar paginación del servidor**: leer `count`/`next` o pedir `page_size`; no paginar en cliente sobre una sola página.
9. **Cambiar las operaciones de escritura**:
   - Alta de producto/material: requiere endpoints de catálogo (hoy solo lectura).
   - Ajuste: usar lotes para materiales y definir flujo para productos.
   - Eliminar: definir borrado lógico real.
10. **Reemplazar los catálogos fijos** (`utils/catalogos.js`) por `/catalog/...` cuando el backend los exponga.
11. **Agregar `unidad_medida` a productos** o acordar un valor por defecto.
12. **Hacer opcional el color** para materiales o agregar el campo en backend.

### 9.2 Backend (si se decide conservar el contrato del frontend)

1. **Endpoint agregado `GET /inventory/items/`** que una `Stock` + catálogo + `NivelMinimo` + precio, con filtros `tipo`, `local`, `search` y paginación.
2. **Enriquecer `StockSerializer`** con `descripcion`, `categoria`, `color`, `unidad_codigo`, `sku`, `talla`, `stock_minimo`, `precio`, `valor_stock`, `activo`.
3. **Exponer precios**: registrar endpoints de `pricing` o incluir `precio_base`/precio final en el ítem.
4. **Agregar unidad de medida a producto/variante** (requiere aprobación del Grupo de Base de Datos).
5. **Agregar color a material** (requiere aprobación del Grupo de Base de Datos).
6. **Endpoints de escritura**: alta/edición/baja de catálogo (hoy solo lectura) y ajuste de stock (`POST` de movimiento con `tipo`, `cantidad > 0` y `referencia`).
7. **Definir `motivo`**: mapearlo a `referencia` o agregar el campo.
8. **Definir nivel mínimo por variante** o documentar que es por producto y ajustar la respuesta.

### 9.3 Acuerdos entre ambos grupos

- ¿El ítem de inventario es producto o variante?
- ¿Cuál es la fuente de verdad del precio (matriz de precios vs campo nuevo)?
- ¿El stock mínimo es por producto o por variante?
- ¿El enum de tipo es `PRODUCTO|MATERIAL` o `producto|material`?
- ¿El ajuste usa cantidad con signo o `tipo` + cantidad positiva?
- ¿Quién envía `local` y cómo se comporta un usuario global?
- ¿Qué roles pueden crear/editar/eliminar inventario? La matriz actual (`permissions.py:48-78`) no define permisos de escritura de catálogo.

---

## 10. Riesgos y supuestos

- Se asume que el backend de inventario en `main` del fork es el mismo que irá a `develop`; el PR #17 solo agrega documentación.
- El PR #16 apunta a `develop` de upstream, que sí tiene la base frontend (`AppShell`, `useAviso`, `formato`, `DashboardPage`). En `main` del fork esos archivos no están; no es un problema de inventario, pero impide ejecutar el PR tal cual sobre este fork.
- El documento `docs/modulo-inventario-documentacion.md` del PR dice que los imports de `http` están comentados, pero el servicio sí los usa. También lista archivos que no están en el PR (`Icono.jsx`, `TextField.jsx`, `Button.jsx` dentro de `features/inventario`). Es desfase de documentación, no de lógica.
- No se auditó el diseño visual, tipografía ni disposición.

---

## 11. Referencias

- `backend/apps/inventory/urls.py:24-51` — rutas registradas.
- `backend/apps/inventory/serializers/stock.py:11-57` — campos de `StockSerializer`.
- `backend/apps/inventory/serializers/catalogo.py` — serializers de catálogo.
- `backend/apps/inventory/serializers/valorizacion.py` — niveles, alertas y valorización.
- `backend/apps/inventory/models.py:21-94` — `Stock`.
- `backend/apps/inventory/models.py:233-242` — restricciones de `MovimientoStock`.
- `backend/apps/inventory/models.py:366-424` — `NivelMinimo`.
- `backend/apps/inventory/services/stock.py:17,53-66` — valores de `tipo` y filtros.
- `backend/apps/inventory/services/valorizacion.py:174-232` — valorización por costo promedio.
- `backend/apps/inventory/permissions.py:48-78,106-138` — matriz de permisos y alcance local.
- `backend/apps/catalog/models.py:118-257` — `Material`, `Producto`, `VarianteProducto`.
- `backend/apps/pricing/models.py` y `backend/apps/pricing/urls.py` — precios sin endpoints.
- `backend/config/settings.py:230-233` — paginación de 20.
- PR #16: `frontend/src/features/inventario/api/inventarioService.js` — contrato y rutas.
- PR #16: `frontend/src/features/inventario/hooks/useInventario.js` — filtros y paginación cliente.
- PR #16: `frontend/src/features/inventario/components/ModalProducto.jsx` — payload de alta/edición.
- PR #16: `frontend/src/features/inventario/components/ModalAjusteStock.jsx` — payload de ajuste.
- PR #16: `frontend/src/features/inventario/components/TablaInventario.jsx` — columnas mostradas.
- PR #16: `frontend/src/features/inventario/utils/catalogos.js` — catálogos fijos.
- `docs/tasks/tareas-grupo-backend-inventario.md` — contrato y alcance del backend.
