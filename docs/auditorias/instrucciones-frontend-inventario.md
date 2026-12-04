# Instrucciones de integración frontend: inventario

Documento de trabajo para el Grupo de Frontend. Describe el contrato real
de la API de inventario y las siete pantallas que faltan en la SPA. No
modifica el alcance de la auditoría publicada en
`docs/auditorias/inventario-frontend-backend.md`; la complementa con
detalle de implementación.

- Prefijo de inventario: `/api/v1/inventory/`
- Prefijo de catálogo de apoyo: `/api/v1/catalog/`
- Autenticación: JWT `Bearer` en `Authorization`
- Paginación por defecto: 20 elementos (`count`, `next`, `previous`,
  `results`)
- Fechas: ISO 8601
- Decimales: se reciben y devuelven como cadena (por ejemplo `"12.5000"`).
  No convertirlos a `Number` para cálculos monetarios sin una librería
  decimal.

---

## 1. Reglas transversales

### 1.1 Alcance multi-local

Cada usuario no global solo ve y opera su local. Un usuario global o
superusuario ve todos los locales.

- Si se envía `?local=<id>` fuera del alcance, la API responde `403`.
- Si el usuario no tiene local asignado y no es global, los listados
  quedan vacíos o responden `403` según el endpoint.
- El frontend no debe inferir el alcance: siempre mostrar lo que la API
  devuelva y manejar `403` como estado de permisos.

### 1.2 Permisos

La API es la fuente de verdad. Si la SPA ya conoce el rol del usuario,
puede ocultar acciones con esta matriz; en todos los casos debe manejar
`401/403` sin romper la pantalla.

| Pantalla | Ver | Crear / operar | Administrar |
| --- | --- | --- | --- |
| Lotes | admin, gerente, operario, vendedor | entrada/consumo: admin, gerente, operario | desperdicio/estado: admin, gerente |
| Transferencias | admin, gerente, operario, vendedor | crear/editar/despachar/recibir/rechazar: admin, gerente, operario | - |
| Movimientos | admin, gerente, operario | - | - |
| Stock | admin, gerente, operario, vendedor | - | - |
| Niveles mínimos | admin, gerente, operario, vendedor | - | admin, gerente |
| Alertas | admin, gerente, operario, vendedor | - | - |
| Consolidado | admin, gerente | - | - |
| Valorización | admin, gerente | - | - |
| Catálogo | todos los roles autenticados | - | - |

El vendedor es de solo lectura en inventario: puede ver lotes, guías,
stock, alertas y catálogo, pero no crear, consumir, despachar ni
administrar.

### 1.3 Errores esperados

- `400`: datos inválidos o regla de negocio (por ejemplo saldo
  insuficiente, lote vencido, motivo vacío).
- `403`: sin permiso RBAC o fuera del alcance local.
- `404`: recurso o query param inexistente.
- `405`: operación no permitida (por ejemplo `PUT` o `DELETE` sobre
  lotes).
- `409` no se usa: las carreras de unicidad se convierten en `400`.

Formato típico de error:

```json
{ "detail": "Saldo insuficiente en L01 de TEL-001: disponible=5.0000, requerido=10.0000." }
```

### 1.4 Lo que no existe

No implementar estas suposiciones del PR de frontend anterior:

- No existe `/api/v1/inventory/items/`.
- No existe ajuste manual de stock por producto.
- No existen endpoints de escritura de catálogo: solo lectura.
- No existe `precio`, `valor_stock` ni `unidad_medida` en el producto.
- No existe color en material.
- No se debe mostrar el stock de un producto como un único saldo: el
  stock de producto vive por variante (`VarianteProducto`).

---

## 2. Pantalla: Lotes

Ruta sugerida: `/inventario/lotes`

### 2.1 Listado

`GET /api/v1/inventory/lotes/`

Filtros:

- `local`: id del local.
- `material`: id del material.
- `estado`: `DISPONIBLE`, `CONSIGNADO`, `EN_TRANSITO`, `RESERVADO`,
  `DANADO`, `VENCIDO`, `DESPERDICIO`.
- `vencimiento`: `vencido`, `vigente`, `sin_fecha`.

Respuesta paginada. Columnas recomendadas:

| Campo | Uso |
| --- | --- |
| `numero_lote` | identificador visible |
| `material_codigo` + `material_nombre` | ítem |
| `local_codigo` | local |
| `es_continuo` | define si se muestra longitud o unidades |
| `longitud_inicial` / `longitud_actual` | solo materiales continuos |
| `costo_unitario` + `moneda` | costo del lote |
| `fecha_ingreso` | fecha de alta |
| `fecha_vencimiento` / `es_vencido` | vencimiento |
| `estado` | estado híbrido |
| `motivo_desperdicio` | visible cuando el estado es `DESPERDICIO` |

### 2.2 Crear lote

`POST /api/v1/inventory/lotes/`

Payload:

```json
{
  "material": 12,
  "local": 1,
  "numero_lote": "ROL-2026-001",
  "cantidad": "100.0000",
  "costo_unitario": "2.50",
  "moneda": "USD",
  "fecha_vencimiento": "2027-01-31",
  "origen": "COMPRA"
}
```

- `moneda`: `USD` o `VES`; por defecto `USD`.
- `origen`: `DIRECTA`, `COMPRA`, `TRANSFERENCIA` o `DEVOLUCION`;
  por defecto `DIRECTA`.
- `fecha_vencimiento` es opcional.
- La creación suma stock automáticamente y registra un movimiento de
  entrada. No crear un movimiento manual desde el frontend.

### 2.3 Entrada a un lote existente

`POST /api/v1/inventory/lotes/{id}/entrada/`

```json
{
  "cantidad": "10.0000",
  "referencia": "OC-2026-45",
  "origen": "COMPRA"
}
```

Respuesta: lote actualizado.

### 2.4 Consumo por medición

`POST /api/v1/inventory/lotes/{id}/consumo/`

```json
{
  "cantidad": "3.5000",
  "referencia": "OP-2026-18"
}
```

Respuesta `201`: movimiento de salida creado.

- Material continuo: descuenta `longitud_actual`.
- Material no continuo: descuenta stock.
- Si el lote está vencido, la API lo marca `VENCIDO` y responde `400`.
- Si el lote está en `DESPERDICIO`, responde `400`.

### 2.5 Marcar desperdicio

`POST /api/v1/inventory/lotes/{id}/marcar-desperdicio/`

```json
{
  "motivo": "Sobrante menor al mínimo aprovechable",
  "cantidad": "2.0000"
}
```

- `motivo` es obligatorio.
- Material continuo: si se omite `cantidad`, se descarta todo el saldo
  remanente y `longitud_actual` queda en `0`.
- Material no continuo: `cantidad` es obligatoria.
- La operación descuenta stock y registra un movimiento `SALIDA` con
  referencia `DESPERDICIO`.
- El estado pasa a `DESPERDICIO` y es irreversible.
- Mostrar confirmación explícita: la acción reduce el stock del local.

### 2.6 Cambiar estado híbrido

`PATCH /api/v1/inventory/lotes/{id}/estado/`

```json
{ "estado": "RESERVADO" }
```

Estados admitidos: `DISPONIBLE`, `CONSIGNADO`, `EN_TRANSITO`,
`RESERVADO`, `DANADO`, `VENCIDO`.

No usar este endpoint para `DESPERDICIO`; para eso existe
`marcar-desperdicio`.

### 2.7 Restricciones de la pantalla

- No hay edición genérica ni borrado de lote.
- No enviar `PUT`, `PATCH` genérico ni `DELETE`.
- Ocultar acciones de escritura al vendedor.

---

## 3. Pantalla: Transferencias

Ruta sugerida: `/inventario/transferencias`

### 3.1 Listado

`GET /api/v1/inventory/guias-transferencia/`

Filtros:

- `estado`: `BORRADOR`, `EN_TRANSITO`, `RECIBIDA`, `RECHAZADA`.
- `local_origen`, `local_destino`: ids de local.
- `local`: guías donde el local sea origen o destino.
- `fecha_desde`, `fecha_hasta`: fechas `YYYY-MM-DD` sobre `creado_en`.

Respuesta paginada. Cada guía incluye `lineas` activas.

Campos de guía:

`id`, `codigo_guia`, `local_origen`, `local_origen_codigo`,
`local_destino`, `local_destino_codigo`, `estado`, `estado_nombre`,
`motivo_rechazo`, `lineas`, `activo`, `creado_en`, `actualizado_en`.

Campos de línea:

`id`, `lote`, `variante`, `tipo_item` (`lote` o `producto`),
`item_codigo`, `item_nombre`, `cantidad`, `cantidad_recibida`,
`unidad_medida`, `unidad_codigo`, `estado`, `estado_nombre`, `activo`.

Columnas recomendadas: `codigo_guia`, origen, destino, estado, fecha,
cantidad de líneas, motivo de rechazo si aplica.

### 3.2 Crear guía

`POST /api/v1/inventory/guias-transferencia/`

```json
{
  "local_origen": 1,
  "local_destino": 2,
  "lineas": [
    { "variante": 7, "cantidad": "20.0000", "unidad_medida": 3 },
    { "lote": 15, "cantidad": "5.0000", "unidad_medida": 3 }
  ]
}
```

Reglas:

- Origen y destino deben ser distintos.
- Cada línea debe tener exactamente `lote` o `variante`, no ambos.
- `cantidad` debe ser positiva.
- `unidad_medida` es obligatoria.
- Si una línea usa `lote`, el lote debe pertenecer al local de origen.
- La guía nace en `BORRADOR`.

### 3.3 Editar guía

`PUT /api/v1/inventory/guias-transferencia/{id}/` o
`PATCH /api/v1/inventory/guias-transferencia/{id}/`

Solo en `BORRADOR`. El payload usa la misma estructura de `lineas`.

- Enviar `id` de línea para conservarla y editarla.
- Las líneas omitidas se desactivan lógicamente.
- Origen, destino y código son inmutables.

### 3.4 Despachar

`POST /api/v1/inventory/guias-transferencia/{id}/despachar/`

Sin body.

- Solo desde `BORRADOR`.
- Descuenta stock en el origen y deja la guía en `EN_TRANSITO`.
- Si hay líneas duplicadas del mismo ítem, la API suma la demanda y
  valida contra el saldo total.
- Si un lote está vencido, lo marca `VENCIDO`, responde `400` y la guía
  permanece en `BORRADOR`.
- Mostrar confirmación: la acción descuenta stock del origen.

### 3.5 Recibir

`POST /api/v1/inventory/guias-transferencia/{id}/recibir/`

Recepción completa:

```json
{}
```

Recepción parcial:

```json
{ "cantidades": { "31": "12.0000", "32": "0.0000" } }
```

- `cantidades` es opcional; las líneas omitidas se reciben completas.
- Cada clave es el `id` de la línea.
- La cantidad no puede ser negativa ni superar lo enviado.
- La API persiste `cantidad_recibida` en cada línea.
- Si `cantidad_recibida < cantidad`, la línea queda `DESVIADA` y la
  diferencia vuelve al origen.
- La guía pasa a `RECIBIDA`.

### 3.6 Rechazar

`POST /api/v1/inventory/guias-transferencia/{id}/rechazar/`

```json
{ "motivo": "Mercancía dañada en tránsito" }
```

- `motivo` es obligatorio y se persiste en `motivo_rechazo`.
- Se permite en `BORRADOR` o `EN_TRANSITO`.
- Si estaba en tránsito, revierte stock al origen.
- La guía pasa a `RECHAZADA`.
- Mostrar `motivo_rechazo` en el detalle y en el listado.

### 3.7 Restricciones

- No hay `DELETE` de guías.
- El vendedor solo puede listar y ver detalle.

---

## 4. Pantalla: Movimientos

Ruta sugerida: `/inventario/movimientos`

`GET /api/v1/inventory/movimientos/`

Filtros:

- `local`: id del local.
- `tipo`: `ENTRADA`, `SALIDA`, `TRANSFERENCIA`.

Ordenamiento: `creado_en` (`?ordering=creado_en` o `-creado_en`).

Respuesta paginada. Campos:

| Campo | Uso |
| --- | --- |
| `tipo` | entrada, salida o transferencia |
| `local_codigo` | local del movimiento |
| `tipo_item` | `material`, `producto` o `null` en históricos |
| `item_codigo` / `item_nombre` | ítem resuelto |
| `material` / `variante` | ids de trazabilidad |
| `cantidad` | cantidad movida |
| `referencia` | guía, lote, compra, consumo o desperdicio |
| `creado_en` | fecha y hora |

Reglas de presentación:

- `tipo_item` es minúscula en este endpoint.
- Para movimientos históricos sin ítem, mostrar “Sin ítem (histórico)”.
- El vendedor no tiene acceso a esta pantalla (`403`).
- No permitir edición ni borrado: es un historial.

---

## 5. Pantalla: Niveles mínimos

Ruta sugerida: `/inventario/niveles-minimos`

### 5.1 Listado

`GET /api/v1/inventory/niveles-minimos/`

Filtros: `local`, `material`, `producto`.

Respuesta paginada. Campos:

`id`, `local`, `local_codigo`, `material`, `producto`, `item`,
`cantidad_minima_alerta`, `activo`, `creado_en`, `actualizado_en`.

- `item` es el nombre legible del material o producto.
- Un nivel referencia exactamente un material o un producto.

### 5.2 Crear

`POST /api/v1/inventory/niveles-minimos/`

```json
{
  "local": 1,
  "material": 12,
  "cantidad_minima_alerta": "5.0000"
}
```

o

```json
{
  "local": 1,
  "producto": 4,
  "cantidad_minima_alerta": "5.0000"
}
```

- Exactamente uno de `material` o `producto`.
- `cantidad_minima_alerta` no puede ser negativa.
- Si ya existe un nivel activo para ese ítem y local, responde `400`.

### 5.3 Actualizar umbral

`PATCH /api/v1/inventory/niveles-minimos/{id}/`

```json
{ "cantidad_minima_alerta": "8.0000" }
```

### 5.4 Baja lógica

`DELETE /api/v1/inventory/niveles-minimos/{id}/`

Respuesta `204`. El registro deja de listarse. No hay borrado físico.

### 5.5 Permisos

- Ver: todos los roles.
- Crear, editar y eliminar: solo admin y gerente.

---

## 6. Pantalla: Alertas

Ruta sugerida: `/inventario/alertas`

`GET /api/v1/inventory/alertas-stock/`

Filtro opcional: `?local=<id>`.

Respuesta: lista simple, sin paginación. Cada alerta:

```json
{
  "alcance": "LOCAL",
  "local": "L01",
  "tipo_item": "MATERIAL",
  "item_id": 12,
  "item": "TEL-001 - Tela Blanca",
  "cantidad_disponible": "3.0000",
  "cantidad_minima": "5.0000"
}
```

- `alcance`: `LOCAL` o `GLOBAL`.
- En alertas `GLOBAL`, `local` es `null`.
- `tipo_item` es mayúscula en este endpoint (`MATERIAL` o `PRODUCTO`).
- Un usuario no global solo recibe alertas de su local.
- Un usuario global sin `local` recibe además las alertas de mínimo
  global de material.
- Los saldos con borrado lógico no se suman.

Columnas recomendadas: alcance, local, tipo, ítem, disponible, mínimo,
faltante (`cantidad_minima - cantidad_disponible`).

---

## 7. Pantalla: Consolidado

Ruta sugerida: `/inventario/consolidado`

Solo admin y gerente.

`GET /api/v1/inventory/stocks/consolidado/`

Respuesta: lista simple, sin paginación.

```json
[
  {
    "tipo": "material",
    "item_codigo": "TEL-001",
    "item_nombre": "Tela Blanca",
    "cantidad_total": "17.0000",
    "cantidad_reservada_total": "0.0000"
  }
]
```

- `tipo` es minúscula (`material` o `producto`).
- Suma el mismo ítem en todos los locales operables.
- No incluye saldos ni ítems con borrado lógico.
- Mostrar una tabla con total disponible y total reservado.

---

## 8. Pantalla: Valorización

Ruta sugerida: `/inventario/valorizacion`

Solo admin y gerente.

`GET /api/v1/inventory/valorizacion/`

Filtros: `local`, `material`.

Respuesta paginada. Cada fila:

```json
{
  "local": "L01",
  "material_id": 12,
  "material": "Tela Blanca",
  "cantidad_disponible": "10.0000",
  "costo_promedio": "2.50",
  "valor_total": "25.00",
  "moneda": "USD"
}
```

- Todos los montos se expresan en USD.
- El costo promedio se calcula por material y local.
- Materiales sin lotes activos se valoran con costo `0`.
- No incluye stock inactivo ni materiales inactivos.
- Mostrar total general sumando `valor_total` de la página o pedir el
  consolidado al backend si se requiere el total global exacto.

---

## 9. Catálogo de apoyo

Estos endpoints son de solo lectura y viven bajo `/api/v1/catalog/`:

| Recurso | Endpoint | Campos principales |
| --- | --- | --- |
| Categorías | `/categorias/` | `id`, `nombre`, `tipo` |
| Subcategorías | `/subcategorias/` | `id`, `categoria`, `categoria_nombre`, `nombre` |
| Unidades de medida | `/unidades-medida/` | `id`, `codigo`, `nombre`, `permite_decimales` |
| Tallas | `/tallas/` | `id`, `codigo`, `nombre`, `orden` |
| Materiales | `/materiales/` | `id`, `codigo`, `nombre`, `categoria`, `unidad_medida`, `es_continuo`, `stock_minimo_global` |
| Productos | `/productos/` | `id`, `codigo`, `nombre`, `descripcion`, `subcategoria`, `tipo` |
| Variantes | `/variantes/` | `id`, `producto`, `producto_nombre`, `talla`, `color`, `sku`, `codigo_barras` |
| Servicios | `/servicios/` | `id`, `nombre`, `descripcion`, `unidad_medida` |

Reglas:

- No hay `POST`, `PUT`, `PATCH` ni `DELETE`: responden `405`.
- Los ítems con borrado lógico no se listan.
- Para armar un selector de producto stockeable, usar variantes; el
  producto no tiene stock ni unidad de medida propios.

---

## 10. Flujos recomendados

### 10.1 Alta de lote

1. Consultar materiales y locales disponibles.
2. Enviar `POST /lotes/` con `cantidad`, `costo_unitario` y moneda.
3. Refrescar el listado y el stock.
4. No crear movimientos manuales.

### 10.2 Consumo

1. Abrir el lote.
2. Validar que el estado no sea `VENCIDO` ni `DESPERDICIO`.
3. Enviar `POST /lotes/{id}/consumo/`.
4. Mostrar el movimiento devuelto y refrescar lote/stock.

### 10.3 Desperdicio

1. Pedir motivo y, si el material no es continuo, cantidad.
2. Confirmar que la acción descuenta stock.
3. Enviar `POST /lotes/{id}/marcar-desperdicio/`.
4. Refrescar lote, stock y movimientos.

### 10.4 Transferencia

1. Crear guía en `BORRADOR` con líneas.
2. Editar mientras siga en `BORRADOR`.
3. Despachar: descuenta origen y pasa a `EN_TRANSITO`.
4. Recibir completo o parcial: suma destino, persiste
   `cantidad_recibida` y deja `RECIBIDA`.
5. Rechazar: persiste `motivo_rechazo`, revierte origen y deja
   `RECHAZADA`.

### 10.5 Alertas y reposición

1. Consultar `/alertas-stock/`.
2. Si el faltante es de material, ofrecer alta de lote o transferencia.
3. Si el faltante es de producto, ofrecer transferencia por variante.
4. No ofrecer ajuste manual de stock.

---

## 11. Estados vacíos y errores de UI

- Sin resultados: mensaje “No hay registros para los filtros
  seleccionados”.
- `403`: “No tiene permisos para esta operación” y ocultar la acción.
- `404` de filtro: limpiar el filtro inválido y recargar.
- `400` de negocio: mostrar `detail` tal cual; no reintentar
  automáticamente.
- Lote vencido: informar que quedó marcado como descartable.
- Desperdicio: informar que el stock fue descontado.
- Recepción parcial: mostrar `cantidad_recibida`, estado `DESVIADA` y
  diferencia devuelta al origen.
- Movimiento histórico sin ítem: mostrar “Sin ítem (histórico)”.

---

## 12. Checklist de aceptación

- [ ] No se consume `/inventory/items/` ni se asume ajuste de stock.
- [ ] El stock de producto se muestra por variante.
- [ ] Se respeta el alcance local y se maneja `403`.
- [ ] Se usa paginación del servidor (20 por página).
- [ ] Lotes: crear, entrada, consumo, desperdicio y estado funcionan.
- [ ] Desperdicio advierte y refleja el descuento de stock.
- [ ] Transferencias: crear, editar, despachar, recibir y rechazar.
- [ ] Recepción parcial muestra `cantidad_recibida` y `DESVIADA`.
- [ ] Rechazo muestra y conserva `motivo_rechazo`.
- [ ] Movimientos muestran `tipo_item`, `item_codigo` e `item_nombre`.
- [ ] Niveles mínimos permiten alta, edición y baja lógica.
- [ ] Alertas distinguen `LOCAL` y `GLOBAL`.
- [ ] Consolidado solo es visible para admin/gerente.
- [ ] Valorización solo es visible para admin/gerente y muestra USD.
- [ ] El vendedor no ve acciones de escritura.
- [ ] Catálogo es solo lectura.
- [ ] Los ítems con borrado lógico no aparecen.

---

## 13. Referencias

- Auditoría: `docs/auditorias/inventario-frontend-backend.md`
- Servicios: `backend/apps/inventory/services/`
- Serializadores: `backend/apps/inventory/serializers/`
- Rutas: `backend/apps/inventory/urls.py` y `backend/apps/catalog/urls.py`
- Permisos: `backend/apps/inventory/permissions.py`
- Choices: `backend/apps/inventory/choices.py` y
  `backend/apps/catalog/choices.py`
