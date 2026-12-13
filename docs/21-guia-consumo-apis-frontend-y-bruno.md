---
status: publicado
type: documento
tags:
  - api
  - frontend
  - inventario
  - bruno
  - integracion
created: 2026-12-04
version: 1.1
---

# 21 Guía de Consumo de APIs para Frontend y Uso de Bruno

Guía de referencia para el **Grupo de Frontend** con el mapa completo de endpoints de la API REST (`/api/v1/`), reglas transversales de consumo en React + Vite, manejo de módulos pendientes o APIs aún no previstas, y manual paso a paso para probar cualquier endpoint con **Bruno**.

---

## 1. Arquitectura General y Entorno Local

Todas las rutas de la API viven bajo el prefijo global `/api/v1/` (definido en `backend/config/urls.py`).

- **Backend local:** `http://localhost:8000`
- **Frontend local (Vite):** `http://localhost:5173`
- **Proxy de desarrollo:** `frontend/vite.config.js` redirige automáticamente `/api/*` hacia `http://localhost:8000`, por lo que desde React puedes llamar directamente a `/api/v1/...` sin problemas de CORS.
- **Trailing slash obligatorio:** Django REST Framework (`DefaultRouter`) exige barra final `/` en todas las rutas (por ejemplo, `/api/v1/inventory/stocks/`). Omitirla puede provocar redirecciones `301` o fallos en `POST`/`PATCH`.

### Estado actual de los 12 módulos del sistema

| Módulo | Prefijo Base | Estado API | Alcance |
| --- | --- | --- | --- |
| **Auth (JWT)** | `/api/v1/auth/` | Activo | Login, refresh y logout con SimpleJWT |
| **Core** | `/api/v1/core/` | Activo | Locales, usuarios y perfil autenticado |
| **Catalog** | `/api/v1/catalog/` | Activo (Solo lectura) | Categorías, subcategorías, unidades, tallas, materiales, productos, variantes y servicios |
| **Inventory** | `/api/v1/inventory/` | Activo | Stocks, movimientos, lotes, guías de transferencia, niveles mínimos, alertas y valorización |
| **Purchasing** | `/api/v1/purchasing/` | Pendiente (`[]`) | Proveedores y órdenes de compra |
| **Production** | `/api/v1/production/` | Activo | Máquinas, operaciones, órdenes de producción, pasos de la ruta y consumos de material |
| **Sales** | `/api/v1/sales/` | Activo | Pedidos de venta, facturación propia, clientes y cobros multi-moneda |
| **Pricing** | `/api/v1/pricing/` | Pendiente (`[]`) | Listas y matrices de precios |
| **HR** | `/api/v1/hr/` | Activo | Trabajadores y asignaciones multi-local (nómina diferida) |
| **Documents** | `/api/v1/documents/` | Pendiente (`[]`) | Comprobantes y documentos PDF |
| **Reports** | `/api/v1/reports/` | Activo | Métricas y dashboard operativo/financiero |
| **Audit** | `/api/v1/audit/` | Pendiente (`[]`) | Bitácora de auditoría |

---

## 2. Autenticación JWT y Ciclo de Sesión

La API usa **SimpleJWT** con autenticación obligatoria por defecto (`IsAuthenticated`). Salvo `/api/v1/auth/token/` y `/api/v1/auth/token/refresh/`, todas las peticiones deben incluir el header:

```http
Authorization: Bearer <access_token>
```

- **Vigencia de tokens:** `access` dura **15 minutos**; `refresh` dura **7 días**.
- **Rotación:** `ROTATE_REFRESH_TOKENS = True` y `BLACKLIST_AFTER_ROTATION = True`. Cada vez que refrescas, obtienes un nuevo `access` y un nuevo `refresh`, y el `refresh` anterior queda invalidado.

### Endpoints de autenticación

| Método | Ruta | Body JSON | Respuesta `200 OK` |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/token/` | `{"nombre_usuario": "...", "password": "..."}` | `{"access": "...", "refresh": "..."}` |
| `POST` | `/api/v1/auth/token/refresh/` | `{"refresh": "..."}` | `{"access": "...", "refresh": "..."}` |
| `POST` | `/api/v1/auth/token/logout/` | `{"refresh": "..."}` | `200 OK` / `205` (invalida el refresh) |

> [!TIP]
> El campo de usuario para login es `nombre_usuario` (definido en `USERNAME_FIELD = 'nombre_usuario'` de `core.Usuario`), no `username` ni `email`.

---

## 3. Convenciones Transversales (DRF)

### Paginación
Configurada globalmente con `PageNumberPagination` y `PAGE_SIZE = 20`:

```json
{
  "count": 45,
  "next": "http://localhost:8000/api/v1/inventory/stocks/?page=2",
  "previous": null,
  "results": [ ... ]
}
```

- Usa `?page=2` para navegar.
- **Excepciones sin paginación** (devuelven un array JSON `[...]` directamente):
  - `GET /api/v1/inventory/stocks/consolidado/`
  - `GET /api/v1/inventory/alertas-stock/`
  - `GET /api/v1/core/perfil/` (devuelve un objeto único `{...}`).

### Filtros, Búsqueda y Ordenamiento
- **Filtros exactos:** `?campo=valor` (ej. `?local=1&tipo=material`).
- **Búsqueda de texto:** `?search=texto` (en los endpoints que declaran `search_fields` o filtro personalizado).
- **Ordenamiento:** `?ordering=campo` o `?ordering=-campo` para descendente.

### Alcance Multi-Local y Permisos RBAC (RF-16)
Cada usuario tiene un `rol` (`admin`, `gerente`, `operario`, `vendedor`), un `local` asignado y una bandera booleana `es_global`:
- El rol `admin` siempre implica `es_global: true`; la API fuerza esa combinación al crear o editar usuarios.
- Si `es_global: true` (o `is_superuser: true`), puede consultar y operar **todos los locales** y ver el consolidado global.
- Si `es_global: false`, debe tener un `local` asignado y solo ve y opera los recursos de ese local. Intentar consultar u operar otro local devuelve `403 Forbidden` o `404`.

| Rol | Permisos en Inventario y Catálogo |
| --- | --- |
| `admin` / `gerente` | Todos los permisos (`stock.ver`, `stock.consolidado`, `movimiento.ver`, `lote.*`, `transferencia.*`, `nivel_minimo.administrar`, `valorizacion.ver`, `catalog.solo_lectura`). |
| `operario` | Ver stock/lotes/movimientos/catálogo, crear/entrar/consumir lotes, crear/despachar/recibir/rechazar transferencias. **No** puede ver `consolidado`, cambiar estado de lote, marcar desperdicio, administrar niveles mínimos ni ver valorización. |
| `vendedor` | Solo lectura de stock, lotes, transferencias y catálogo. |

### Códigos de Estado HTTP
- `200 OK` / `201 Created` / `204 No Content`: operación exitosa.
- `400 Bad Request`: error de validación de campos o regla de negocio (`{"detail": "mensaje"}` o `{"campo": ["error"]}`).
- `401 Unauthorized`: token faltante, inválido o expirado (disparar refresh).
- `403 Forbidden`: el usuario no tiene el permiso RBAC o intenta operar un local fuera de su alcance.
- `404 Not Found`: recurso o query param (`local`, `material`) inexistente.
- `405 Method Not Allowed`: método HTTP no permitido (ej. intentar `POST` en catálogo o `PUT` en lotes).

---

## 4. Mapa Completo de APIs Implementadas

```mermaid
flowchart LR
    Auth["/api/v1/auth/"] --> Core["/api/v1/core/"]
    Auth --> Catalog["/api/v1/catalog/"]
    Auth --> Inv["/api/v1/inventory/"]
    Core -->|"local, perfil"| Inv
    Catalog -->|"material, variante, unidad"| Inv
```

### 4.1 Módulo Core (`/api/v1/core/`)

| Método | Ruta | Permiso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/core/perfil/` | Usuario autenticado activo | Devuelve los datos del usuario logueado (`rol`, `local`, `local_info`, `es_global`). **Llamar inmediatamente tras el login.** |
| `PATCH` | `/api/v1/core/perfil/` | Usuario autenticado activo | Actualiza `nombre`, `apellido` y `correo` propios. `rol`, `local`, `es_global` y `activo` son de solo lectura. |
| `POST` | `/api/v1/core/perfil/cambiar-password/` | Usuario autenticado activo | Body `{"password_actual": "...", "password_nuevo": "..."}`. Revoca los refresh tokens emitidos. |
| `GET` | `/api/v1/core/locales/` | Cualquier usuario activo | Lista locales activos dentro del alcance del usuario. Admin puede usar `?activo=false` para ver dados de baja. |
| `POST` | `/api/v1/core/locales/` | Solo Admin | Crea un local (`codigo`, `nombre`, `direccion`, `telefono`, `persona_contacto`). |
| `GET` / `PATCH` / `DELETE` | `/api/v1/core/locales/{id}/` | Solo Admin para escritura | Detalle, edición y baja lógica del local. |
| `POST` | `/api/v1/core/locales/{id}/reactivar/` | Solo Admin | Reactiva un local dado de baja. |
| `GET` / `POST` | `/api/v1/core/usuarios/` | Solo Admin | Lista paginada (incluye inactivos; filtros `rol`, `es_global`, `activo`, `local`) y alta de usuarios. |
| `GET` / `PATCH` / `DELETE` | `/api/v1/core/usuarios/{id}/` | Solo Admin | Detalle, edición y baja lógica. La baja revoca los refresh tokens. |
| `POST` | `/api/v1/core/usuarios/{id}/activar/` | Solo Admin | Reactiva un usuario dado de baja. |
| `POST` | `/api/v1/core/usuarios/{id}/restablecer-password/` | Solo Admin | Body `{"password": "..."}`. Revoca los refresh tokens del usuario. |

**Payload de alta de usuario (`POST /api/v1/core/usuarios/`):**
```json
{
  "nombre_usuario": "jorge_op",
  "correo": "jorge@dllsublimados.com",
  "nombre": "Jorge",
  "apellido": "Pérez",
  "rol": "operario",
  "local": 1,
  "es_global": false,
  "password": "Clave-Segura-123"
}
```
El campo `password` es obligatorio al crear y opcional al editar. El rol `admin` fuerza `es_global: true`; un usuario con `es_global: false` debe enviar `local`.

**Ejemplo de respuesta `GET /api/v1/core/perfil/`:**
```json
{
  "id": 3,
  "nombre_usuario": "jorge_op",
  "correo": "jorge@dllsublimados.com",
  "nombre": "Jorge",
  "apellido": "Pérez",
  "rol": "operario",
  "rol_display": "Operario de producción",
  "local": 1,
  "local_info": {
    "id": 1,
    "codigo": "L01",
    "nombre": "Local Principal",
    "direccion": "Av. Bolívar 123",
    "telefono": "0414-0000000",
    "persona_contacto": "Ana Gómez",
    "activo": true
  },
  "es_global": false,
  "activo": true,
  "is_superuser": false
}
```

---

### 4.2 Módulo Catálogo (`/api/v1/catalog/`) — Solo Lectura

Todos los endpoints aceptan únicamente `GET` (requieren permiso `catalog.solo_lectura`, incluido en todos los roles). Úsalos para poblar `<select>`, autocompletados y tablas de referencia.

| Endpoint | Filtros (`?campo=`) | Búsqueda (`?search=`) | Campos principales |
| --- | --- | --- | --- |
| `/api/v1/catalog/categorias/` | `tipo` | `nombre` | `id, nombre, tipo` |
| `/api/v1/catalog/subcategorias/` | `categoria` | `nombre` | `id, categoria, categoria_nombre, nombre` |
| `/api/v1/catalog/unidades-medida/` | — | `codigo, nombre` | `id, codigo, nombre, permite_decimales` |
| `/api/v1/catalog/tallas/` | — | `codigo, nombre` | `id, codigo, nombre, orden` |
| `/api/v1/catalog/materiales/` | `categoria, unidad_medida, es_continuo` | `codigo, nombre` | `id, codigo, nombre, categoria, categoria_nombre, unidad_medida, unidad_codigo, es_continuo, stock_minimo_global` |
| `/api/v1/catalog/productos/` | `subcategoria, tipo` | `codigo, nombre` | `id, codigo, nombre, descripcion, subcategoria, subcategoria_nombre, tipo` |
| `/api/v1/catalog/variantes/` | `producto, talla` | `sku, codigo_barras, color` | `id, producto, producto_nombre, talla, talla_codigo, color, sku, codigo_barras` |
| `/api/v1/catalog/servicios/` | — | `nombre` | `id, nombre, descripcion, unidad_medida` |

---

### 4.3 Módulo Inventario (`/api/v1/inventory/`)

#### A. Stocks y Movimientos

| Método | Ruta | Permiso | Query Params |
| --- | --- | --- | --- |
| `GET` | `/api/v1/inventory/stocks/` | `inventory.stock.ver` | `local`, `tipo` (`material` \| `producto`), `material`, `variante`, `search`, `ordering` (`cantidad_disponible`, `actualizado_en`) |
| `GET` | `/api/v1/inventory/stocks/{id}/` | `inventory.stock.ver` | — |
| `GET` | `/api/v1/inventory/stocks/consolidado/` | `inventory.stock.consolidado` (solo `es_global`) | — |
| `GET` | `/api/v1/inventory/movimientos/` | `inventory.movimiento.ver` | `local`, `tipo` (`ENTRADA` \| `SALIDA` \| `TRANSFERENCIA`), `ordering` (`creado_en`) |
| `GET` | `/api/v1/inventory/movimientos/{id}/` | `inventory.movimiento.ver` | — |

**Ejemplo respuesta `GET /api/v1/inventory/stocks/` (ítem dentro de `results`):**
```json
{
  "id": 12,
  "local": 1,
  "local_codigo": "L01",
  "tipo_item": "material",
  "material": 4,
  "variante": null,
  "item_codigo": "MAT-TEL-01",
  "item_nombre": "Tela Microdurazno Blanca",
  "cantidad_disponible": "150.0000",
  "cantidad_reservada": "0.0000",
  "creado_en": "2026-12-01T10:00:00Z",
  "actualizado_en": "2026-12-04T14:20:00Z"
}
```

#### B. Lotes (Trazabilidad, Consumo por Medición, Desperdicio y Estados)

> [!IMPORTANT]
> `LoteViewSet` **no permite** `PUT` ni `PATCH /lotes/{id}/` genérico ni `DELETE`. Todas las mutaciones se realizan mediante `POST` en sus acciones o `PATCH /lotes/{id}/estado/`.

| Método | Ruta | Permiso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/inventory/lotes/` | `inventory.lote.ver` | Filtros: `local`, `material`, `estado`, `vencimiento` |
| `GET` | `/api/v1/inventory/lotes/{id}/` | `inventory.lote.ver` | Detalle del lote (`es_vencido` calculado) |
| `POST` | `/api/v1/inventory/lotes/` | `inventory.lote.entrada` | Crea lote con entrada inicial |
| `POST` | `/api/v1/inventory/lotes/{id}/entrada/` | `inventory.lote.entrada` | Suma cantidad a un lote existente |
| `POST` | `/api/v1/inventory/lotes/{id}/consumo/` | `inventory.lote.consumir` | Descuenta por medición y devuelve el `MovimientoStock` creado (`201`) |
| `POST` | `/api/v1/inventory/lotes/{id}/marcar-desperdicio/` | `inventory.lote.administrar` | Consolida el lote en desperdicio con motivo |
| `PATCH` | `/api/v1/inventory/lotes/{id}/estado/` | `inventory.lote.administrar` | Cambia el estado híbrido del lote |

**Estados válidos de Lote (`EstadoLote`):**
`DISPONIBLE`, `CONSIGNADO`, `EN_TRANSITO`, `RESERVADO`, `DANADO`, `VENCIDO`, `DESPERDICIO`.

**Payloads de ejemplo para Lotes:**
- `POST /api/v1/inventory/lotes/`
  ```json
  {
    "material": 4,
    "local": 1,
    "numero_lote": "LOT-2026-001",
    "cantidad": "50.0000",
    "costo_unitario": "3.50",
    "moneda": "USD",
    "fecha_vencimiento": null,
    "origen": "DIRECTA"
  }
  ```
- `POST /api/v1/inventory/lotes/{id}/entrada/`
  ```json
  {
    "cantidad": "20.0000",
    "referencia": "Reposición rollo #2",
    "origen": "DIRECTA"
  }
  ```
- `POST /api/v1/inventory/lotes/{id}/consumo/`
  ```json
  {
    "cantidad": "12.5000",
    "referencia": "Orden producción #45"
  }
  ```
- `POST /api/v1/inventory/lotes/{id}/marcar-desperdicio/`
  ```json
  {
    "motivo": "Rollo manchado por humedad en almacén",
    "cantidad": "5.0000"
  }
  ```
  *(Nota: `cantidad` es opcional en `marcar-desperdicio`; si se omite o es `null`, consolida el saldo restante del lote).*
- `PATCH /api/v1/inventory/lotes/{id}/estado/`
  ```json
  {
    "estado": "RESERVADO"
  }
  ```

#### C. Guías de Transferencia entre Locales

```mermaid
stateDiagram-v2
    [*] --> BORRADOR: POST crear
    BORRADOR --> EN_TRANSITO: POST despachar
    EN_TRANSITO --> RECIBIDA: POST recibir
    EN_TRANSITO --> RECHAZADA: POST rechazar
    BORRADOR --> RECHAZADA: POST rechazar
    RECIBIDA --> [*]
    RECHAZADA --> [*]
```

| Método | Ruta | Permiso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/inventory/guias-transferencia/` | `inventory.transferencia.ver` | Filtros: `estado`, `local`, `fecha_desde`, `fecha_hasta`, `ordering` (`creado_en`, `codigo_guia`) |
| `GET` | `/api/v1/inventory/guias-transferencia/{id}/` | `inventory.transferencia.ver` | Detalle con `lineas` anidadas |
| `POST` | `/api/v1/inventory/guias-transferencia/` | `inventory.transferencia.crear` | Crea guía en `BORRADOR` |
| `PUT` / `PATCH` | `/api/v1/inventory/guias-transferencia/{id}/` | `inventory.transferencia.crear` | Reemplaza `lineas` (solo si está en `BORRADOR`) |
| `POST` | `/api/v1/inventory/guias-transferencia/{id}/despachar/` | `inventory.transferencia.despachar` | Sin body (`{}`); genera salidas en origen |
| `POST` | `/api/v1/inventory/guias-transferencia/{id}/recibir/` | `inventory.transferencia.recibir` | Genera entradas en destino (admite cantidades parciales) |
| `POST` | `/api/v1/inventory/guias-transferencia/{id}/rechazar/` | `inventory.transferencia.rechazar` | Rechaza con `motivo` obligatorio |

**Payloads de ejemplo para Guías:**
- `POST /api/v1/inventory/guias-transferencia/` (cada línea envía `lote` **o** `variante`, nunca ambos):
  ```json
  {
    "local_origen": 1,
    "local_destino": 2,
    "lineas": [
      {
        "lote": 10,
        "variante": null,
        "cantidad": "15.0000",
        "unidad_medida": 1
      },
      {
        "lote": null,
        "variante": 8,
        "cantidad": "24.0000",
        "unidad_medida": 2
      }
    ]
  }
  ```
- `POST /api/v1/inventory/guias-transferencia/{id}/recibir/`:
  - Recepción total: enviar `{}` (body vacío).
  - Recepción parcial: enviar un diccionario `{ "<linea_id>": "<cantidad>" }`:
    ```json
    {
      "cantidades": {
        "31": "14.5000",
        "32": "24.0000"
      }
    }
    ```
- `POST /api/v1/inventory/guias-transferencia/{id}/rechazar/`:
  ```json
  {
    "motivo": "Mercancía llegó dañada en transporte"
  }
  ```

#### D. Niveles Mínimos, Alertas y Valorización

| Método | Ruta | Permiso | Descripción / Filtros |
| --- | --- | --- | --- |
| `GET` | `/api/v1/inventory/niveles-minimos/` | `inventory.stock.ver` | Filtros: `local`, `material`, `producto` |
| `POST` | `/api/v1/inventory/niveles-minimos/` | `inventory.nivel_minimo.administrar` | Body: `{"local": 1, "material": 4, "producto": null, "cantidad_minima_alerta": "20.0000"}` |
| `PATCH` | `/api/v1/inventory/niveles-minimos/{id}/` | `inventory.nivel_minimo.administrar` | Body: `{"cantidad_minima_alerta": "25.0000"}` |
| `DELETE` | `/api/v1/inventory/niveles-minimos/{id}/` | `inventory.nivel_minimo.administrar` | Borrado lógico (`204 No Content`) |
| `GET` | `/api/v1/inventory/alertas-stock/` | `inventory.stock.ver` | Lista sin paginar de ítems bajo mínimo (`?local=` opcional) |
| `GET` | `/api/v1/inventory/valorizacion/` | `inventory.valorizacion.ver` | Filtros: `local`, `material`. Paginada, montos en `USD` |

---

### 4.4 Módulo RRHH (`/api/v1/hr/`)

Gestiona trabajadores y su asignación multi-local (RF-48). La nómina y comisiones (RF-49 a RF-51) siguen diferidas. Acceso permitido a `admin` (global) y `gerente` (solo su local); `operario` y `vendedor` reciben `403`.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/v1/hr/trabajadores/` | Lista paginada. Admin ve todos; gerente solo trabajadores con asignación activa a su local. Filtros: `cargo`, `activo`; búsqueda: `nombre_completo`, `correo`, `telefono`. |
| `POST` | `/api/v1/hr/trabajadores/` | Crea trabajador. Admin lo deja sin asignación; gerente lo asigna automáticamente a su local como principal. |
| `GET` / `PATCH` / `DELETE` | `/api/v1/hr/trabajadores/{id}/` | Detalle, edición y baja lógica. El vínculo `usuario` es opcional y 1:1: un usuario no puede pertenecer a dos trabajadores. |
| `POST` | `/api/v1/hr/trabajadores/{id}/activar/` | Reactiva un trabajador dado de baja. |
| `GET` | `/api/v1/hr/trabajador-locales/` | Lista asignaciones. Admin ve todas; gerente solo las de su local. Filtros: `activo`, `es_principal`, `trabajador`, `local`. |
| `POST` | `/api/v1/hr/trabajador-locales/` | Crea la asignación `{"trabajador": 1, "local": 2, "es_principal": false}`. Si el par ya existía dado de baja, lo reactiva. El gerente solo puede usar su local. |
| `PATCH` | `/api/v1/hr/trabajador-locales/{id}/` | Solo permite cambiar `es_principal`. |
| `DELETE` | `/api/v1/hr/trabajador-locales/{id}/` | Baja lógica. Si era el principal, promueve otra asignación activa. |
| `POST` | `/api/v1/hr/trabajador-locales/{id}/marcar-principal/` | Marca esa asignación como principal; solo una asignación activa puede serlo. |

**Regla de local principal:** si un trabajador tiene asignaciones activas, siempre existe exactamente una con `es_principal: true`. Los servicios ajustan las marcas de forma transaccional al crear, mover, dar de baja o marcar el principal.

**Cargos válidos (`cargo`):** `IMPRESOR`, `VENDEDOR`, `DISENADOR`, `PLANCHADOR`, `CONFECCIONADOR`.

**Payload de alta de trabajador (`POST /api/v1/hr/trabajadores/`):**
```json
{
  "nombre_completo": "Ana Pérez",
  "cargo": "VENDEDOR",
  "telefono": "0414-1234567",
  "correo": "ana@dllsublimados.com",
  "fecha_ingreso": "2026-12-08",
  "usuario": null
}
```

**Respuesta de trabajador (resumen):**
```json
{
  "id": 1,
  "nombre_completo": "Ana Pérez",
  "cargo": "VENDEDOR",
  "cargo_display": "Vendedor",
  "telefono": "0414-1234567",
  "correo": "ana@dllsublimados.com",
  "fecha_ingreso": "2026-12-08",
  "usuario": null,
  "usuario_info": null,
  "asignaciones": [
    {
      "id": 5,
      "trabajador": 1,
      "trabajador_nombre": "Ana Pérez",
      "local": 1,
      "local_info": { "id": 1, "codigo": "L01", "nombre": "Local Principal" },
      "es_principal": true,
      "activo": true
    }
  ],
  "activo": true
}
```

---

### 4.5 Módulo Ventas (`/api/v1/sales/`)

Pedidos de venta con máquina de estados (RF-37 a RF-39, RF-43), facturación propia con descuento de stock (RF-40, RF-41), clientes con historial (RF-36) y cobros multi-moneda (RF-42). La consulta de saldo valida el alcance multi-local del pedido: un usuario de otro local recibe `403`.

- **Roles:** `admin` y `gerente` operan todo; `vendedor` administra clientes, consulta/crea pedidos, registra cobros y emite facturas; `operario` solo consulta pedidos.
- **Alcance multi-local:** el queryset se filtra por `locales_operables(usuario)`. Enviar `?local=` fuera de alcance responde `403`.
- **Sin `PUT` ni `DELETE`:** los pedidos se editan con `PATCH` y se anulan con `POST .../anular/`.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/v1/sales/pedidos/` | Lista paginada. Filtros: `local`, `vista` (`abiertos` = `COTIZADO`/`CONFIRMADO`/`EN_PRODUCCION`/`LISTO`, `ventas` = `ENTREGADO`/`FACTURADO`), `estado`, `cliente`, `search` (código). |
| `POST` | `/api/v1/sales/pedidos/` | Crea un pedido en `COTIZADO` con sus líneas (RF-37). |
| `GET` / `PATCH` | `/api/v1/sales/pedidos/{id}/` | Detalle con líneas, cobros y facturas, y edición parcial (RF-37, RF-39). |
| `POST` | `/api/v1/sales/pedidos/{id}/confirmar/` | `COTIZADO → CONFIRMADO`; bloquea el precio de las líneas. |
| `POST` | `/api/v1/sales/pedidos/{id}/enviar-produccion/` | `CONFIRMADO → EN_PRODUCCION`. |
| `POST` | `/api/v1/sales/pedidos/{id}/marcar-listo/` | `EN_PRODUCCION → LISTO`; también lo dispara el cierre de una orden de producción. |
| `POST` | `/api/v1/sales/pedidos/{id}/entregar/` | `LISTO → ENTREGADO`. |
| `POST` | `/api/v1/sales/pedidos/{id}/anular/` | Anula con `{"motivo": "..."}` obligatorio y revierte stock (RF-43). |
| `POST` | `/api/v1/sales/pedidos/{id}/facturar/` | Emite la factura propia del pedido y descuenta stock (RF-40). |
| `GET` | `/api/v1/sales/pedidos/{id}/nota-entrega/` | Estructura de la nota de entrega física (RF-41). |
| `GET` | `/api/v1/sales/facturas/` | Lista paginada. Filtros: `local`, `estado`, `tipo`, `fecha_desde`, `fecha_hasta`, `search` (número). |
| `GET` | `/api/v1/sales/facturas/{id}/` | Detalle de la factura dentro del alcance del usuario. |
| `POST` | `/api/v1/sales/facturas/emitir/` | Emisión directa con `{"pedido": 1, "tipo": "PROPIA"}`. |
| `POST` | `/api/v1/sales/facturas/{id}/anular/` | Anula con `{"motivo": "..."}` y revierte stock (RF-43). |
| `GET` / `POST` | `/api/v1/sales/clientes/` | Lista clientes activos (`?search`, `?con_rif`) y crea uno nuevo (RF-36). |
| `GET` / `PATCH` / `DELETE` | `/api/v1/sales/clientes/{id}/` | Detalle, edición y baja lógica del cliente. |
| `GET` | `/api/v1/sales/clientes/{id}/pedidos/` | Historial de pedidos del cliente filtrado por el alcance multi-local. |
| `GET` / `POST` | `/api/v1/sales/cobros/` | Lista paginada (filtros `pedido`, `moneda`, `metodo`, `fecha_desde`, `fecha_hasta`) y registra un cobro (RF-42). |
| `GET` | `/api/v1/sales/cobros/{id}/` | Detalle del cobro con los datos de su pedido. |
| `POST` | `/api/v1/sales/cobros/{id}/anular/` | Anula el cobro y restituye el saldo pendiente del pedido. |
| `GET` | `/api/v1/sales/cobros/saldo/?pedido={id}` | Resumen en USD del pedido (`total_usd`, `pagado_usd`, `saldo_pendiente_usd`). |

**Payload de alta de pedido (`POST /api/v1/sales/pedidos/`):**
```json
{
  "cliente": 1,
  "local": 1,
  "moneda": "USD",
  "fecha_compromiso": "2026-12-20",
  "lineas": [
    {
      "tipo_linea": "PRODUCTO",
      "variante": 3,
      "cantidad": "2.0000",
      "precio_unitario": "12.50"
    }
  ]
}
```

Si se omite `precio_unitario`, el servicio intenta cotizar contra `pricing`. Ese módulo aún no expone `pricing.services`, así que **mientras no esté disponible, envía el precio explícito por línea** para evitar `500`.

**Payloads de ejemplo para clientes y cobros:**

- `POST /api/v1/sales/clientes/` (`rif` vacío o `null` crea un consumidor final):
  ```json
  {
    "nombre": "Ana Pérez",
    "telefono": "0414-1234567",
    "correo": "ana@example.com",
    "rif": "V-12345678"
  }
  ```
- `POST /api/v1/sales/cobros/` (en `VES`, si se omite `tasa_aplicada` se usa la tasa vigente):
  ```json
  {
    "pedido": 1,
    "monto": "5.00",
    "moneda": "USD",
    "metodo": "EFECTIVO",
    "referencia": "REF-001"
  }
  ```
- Respuesta de `GET /api/v1/sales/cobros/saldo/?pedido=1`:
  ```json
  {
    "pedido": 1,
    "codigo": "PED-L01-0001",
    "total_usd": "15.08",
    "pagado_usd": "5.00",
    "saldo_pendiente_usd": "10.08"
  }
  ```

**Transiciones válidas del pedido:** `COTIZADO → CONFIRMADO → EN_PRODUCCION → LISTO → ENTREGADO → FACTURADO`; cualquier intento fuera de orden responde `400`.

---

### 4.6 Módulo Producción (`/api/v1/production/`)

Parque de máquinas y registro de operaciones por paso (RF-33), más el ciclo completo de órdenes de producción, pasos de la ruta y consumos de material (RF-30 a RF-32, RF-34, RF-35).

- **Roles:** `admin` y `gerente` operan todo; `operario` crea órdenes, opera pasos, registra operaciones y consumos; `vendedor` solo consulta órdenes.
- **Alcance multi-local:** `?local=` fuera de alcance responde `403`; los filtros por `paso`, `orden_produccion`, `maquina` u `operador` también se validan contra los locales operables.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/v1/production/maquinas/` | Lista paginada de máquinas activas. Filtros: `local`, `tipo`, `estado`, `search` (código/nombre). |
| `POST` | `/api/v1/production/maquinas/` | Registra una máquina en un local operable. |
| `GET` / `PATCH` / `DELETE` | `/api/v1/production/maquinas/{id}/` | Detalle, edición y baja lógica (`activo=false`). |
| `PATCH` | `/api/v1/production/maquinas/{id}/estado/` | Cambia el estado operativo con `{"estado": "MANTENIMIENTO"}`. |
| `GET` | `/api/v1/production/operaciones/` | Historial paginado. Filtros: `paso`, `orden_produccion`, `maquina`, `operador`, `resultado`. |
| `POST` | `/api/v1/production/operaciones/` | Registra una operación y acumula `horas_operativas` en la máquina. |
| `GET` | `/api/v1/production/operaciones/{id}/` | Detalle de la operación. |
| `GET` / `POST` | `/api/v1/production/ordenes/` | Lista órdenes (`?local`, `?estado`, `?pedido_venta_id`, `?search`) y crea una directa o desde un pedido (RF-30). |
| `GET` / `PATCH` | `/api/v1/production/ordenes/{id}/` | Detalle y actualización de la fecha límite. |
| `POST` | `/api/v1/production/ordenes/{id}/iniciar/` | `CREADA → EN_PRODUCCION`. |
| `POST` | `/api/v1/production/ordenes/{id}/cerrar/` | Cierra, costea e ingresa el producto terminado al stock; body opcional `{"moneda": "USD", "tarifa_hora": "0.00"}`. |
| `POST` | `/api/v1/production/ordenes/{id}/anular/` | Anula una orden no terminada con `{"motivo": "..."}`. |
| `GET` / `POST` | `/api/v1/production/pasos/` | Lista pasos (`?orden_produccion`, `?local`, `?estado`) y agrega uno a la ruta (RF-31). |
| `GET` / `PATCH` | `/api/v1/production/pasos/{id}/` | Detalle y edición del paso; `PUT` no está permitido. |
| `POST` | `/api/v1/production/pasos/{id}/iniciar/` | Inicia el paso si el anterior ya terminó. |
| `POST` | `/api/v1/production/pasos/{id}/terminar/` | Marca el paso en proceso como terminado. |
| `POST` | `/api/v1/production/pasos/{id}/asignar/` | Asigna el trabajador responsable (`{"trabajador": 4}`). |
| `GET` / `POST` | `/api/v1/production/consumos/` | Lista consumos (`?paso`, `?orden_produccion`, `?tipo`) y registra uso o desperdicio sobre lote o stock (RF-32, RF-34). |
| `GET` | `/api/v1/production/consumos/{id}/` | Detalle del consumo. Los consumos son historial: no se editan ni se borran. |

**Payload de alta de máquina:**
```json
{
  "codigo": "MQ-001",
  "nombre": "Plancha de calor 40x60",
  "local": 1,
  "tipo": "PLANCHA",
  "estado": "OPERATIVA"
}
```

**Payload de alta de operación:**
```json
{
  "paso": 10,
  "maquina": 1,
  "operador_trabajador": 4,
  "duracion_minutos": "45.00",
  "resultado": "COMPLETADO",
  "nota": ""
}
```

Las operaciones son historial: no se editan ni se borran.

**Payload de alta de orden (`POST /api/v1/production/ordenes/`):**
```json
{
  "variante": 3,
  "cantidad": "10.0000",
  "local_origen": 1,
  "fecha_limite": "2026-12-20",
  "pasos": [
    {
      "orden_paso": 1,
      "tipo": "IMPRESION",
      "local": 1,
      "trabajador": 4,
      "descripcion_tarea": "Impresión de la prenda"
    }
  ]
}
```

**Payload de consumo (`POST /api/v1/production/consumos/`):** envía `lote` **o** `stock`, nunca ambos.
```json
{
  "paso": 10,
  "cantidad_consumida": "2.5000",
  "unidad_medida": 1,
  "lote": 7,
  "tipo": "USO",
  "motivo_desperdicio": ""
}
```

---

## 5. Módulos Pendientes y Cómo Consumir una API Aún No Prevista

Los módulos `purchasing`, `pricing`, `documents` y `audit` ya tienen su prefijo reservado en `backend/config/urls.py`, pero su `urls.py` está actualmente vacío (`urlpatterns = []`). `reports` sí está activo con el dashboard operativo. En `sales` y `production` están montados todos sus viewsets: pedidos, facturas, clientes y cobros; máquinas, operaciones, órdenes, pasos y consumos.

Cuando necesites integrar un endpoint que **todavía no existe** o **aún no está documentado**:

1. **Contrato estándar garantizado por el proyecto:**
   - **URL:** `/api/v1/<modulo>/<recurso-en-kebab-case>/` (con `/` final).
   - **Acciones personalizadas:** `POST` o `PATCH` sobre `/api/v1/<modulo>/<recurso>/{id}/<accion-kebab-case>/`.
   - **Autenticación:** `Authorization: Bearer <access>`.
   - **Listados:** paginados por defecto con `?page=` y `{ count, next, previous, results }` (`PAGE_SIZE = 20`).
   - **Errores:** `400` con `{"detail": "..."}` o `{"campo": ["..."]}`, `401`, `403`, `404`.
   - **Decimales:** DRF serializa campos `DecimalField` como **strings** (ej. `"15.0000"`). En JS debes parsearlos con `Number()` o formatearlos sin asumir que llegan como `number` nativo.

2. **Cómo descubrir un endpoint recién publicado sin esperar documentación:**
   - **En código:** revisa `backend/apps/<modulo>/urls.py` (rutas), `serializers.py` (campos de entrada/salida) y `permissions.py` (roles permitidos).
   - **En vivo con Bruno:** envía una petición `OPTIONS /api/v1/<modulo>/<recurso>/` con tu Bearer token; DRF responde con los métodos permitidos y metadatos de los campos.

3. **Estrategia recomendada en Frontend mientras la API no existe:**
   - Centraliza las llamadas en servicios por módulo (`frontend/src/services/<modulo>Service.js`) usando un único `apiClient`.
   - Si desarrollas la UI antes de que Backend libere el endpoint, devuelve datos simulados (**mocks**) desde el servicio respetando **exactamente** la estructura DRF (`{ count, next, previous, results }`) y los tipos de dato (`string` para decimales, IDs numéricos para FKs). Así, cuando Backend publique la API, solo reemplazas el retorno simulado por `apiClient.get(...)` sin tocar ningún componente React.

---

## 6. Guía de Integración en React + Vite

1. **Cliente HTTP único (`apiClient`):**
   - Configura `baseURL: "/api/v1"` (aprovechando el proxy de `vite.config.js`).
   - Adjunta `Authorization: Bearer <access>` en cada request.
   - Intercepta respuestas `401`: llama a `POST /api/v1/auth/token/refresh/` con el `refresh` token, actualiza ambos tokens en memoria/`localStorage` y reintenta la petición original. Si el refresh también falla (`401`), limpia la sesión y redirige al Login.
2. **Flujo de arranque tras el Login:**
   - `POST /api/v1/auth/token/` → guarda `access` y `refresh`.
   - `GET /api/v1/core/perfil/` → guarda `rol`, `local` y `es_global` en tu contexto/store global.
   - Carga catálogos base (`/api/v1/catalog/unidades-medida/`, `materiales/`, `productos/`, `variantes/`) según necesite la vista.
3. **UI basada en permisos y alcance:**
   - Usa `perfil.rol` y `perfil.es_global` para ocultar o deshabilitar botones que el backend rechazará con `403` (ej. ocultar "Consolidado Global" si `es_global === false`, ocultar "Valorización" si `rol === 'operario'` o `'vendedor'`).
4. **Manejo de errores en formularios:**
   - Si el backend responde `400`, muestra `error.response.data.detail` como alerta general, o mapea cada clave de `error.response.data` al campo correspondiente del formulario.

---

## 7. Guía Práctica de Uso de Bruno

**Bruno** es un cliente API open-source, rápido y offline-first (alternativa ligera a Postman) que guarda las colecciones como archivos locales. Úsalo para verificar que los endpoints responden como esperas antes de depurar código en React.

### Paso 1: Crear una colección y el entorno `Local`
1. Abre Bruno y haz clic en **Create Collection** (por ejemplo, nómbrala `DLL Sublimados API`).
2. En la esquina superior derecha, haz clic en **No Environment** → **Configure** → **Create Environment** y nómbralo `Local`.
3. Agrega las siguientes variables en el entorno `Local`:
   - `baseUrl`: `http://localhost:8000/api/v1`
   - `username`: tu `nombre_usuario` de prueba
   - `password`: tu contraseña
   - `accessToken`: *(dejar vacío)*
   - `refreshToken`: *(dejar vacío)*
   - `localId`: `1`
4. Guarda y asegúrate de seleccionar el entorno `Local` arriba a la derecha.

### Paso 2: Configurar Bearer Auth en la Colección
1. Haz clic en los tres puntos (`...`) junto al nombre de tu colección → **Settings** → pestaña **Auth**.
2. Selecciona **Bearer Token**.
3. En el campo Token escribe: `{{accessToken}}` y guarda.
4. En cada nueva petición que crees dentro de la colección, en la pestaña **Auth** elige **Inherit** (heredará automáticamente el `{{accessToken}}`).

### Paso 3: Automatizar el Login (`post-response` script)
1. Crea una petición `POST` llamada `Login`:
   - **URL:** `{{baseUrl}}/auth/token/`
   - **Auth:** `No Auth`
   - **Body (JSON):**
     ```json
     {
       "nombre_usuario": "{{username}}",
       "password": "{{password}}"
     }
     ```
2. Ve a la pestaña **Script** → **Post Response** y pega:
   ```javascript
   if (res.status === 200) {
     bru.setEnvVar("accessToken", res.body.access);
     bru.setEnvVar("refreshToken", res.body.refresh);
   }
   ```
3. Ejecuta **Send**. Si responde `200 OK`, Bruno guardará automáticamente tus tokens en el entorno `Local`.

### Paso 4: Orden recomendado de pruebas (Smoke Test)
Ejecuta las peticiones en este orden para validar el flujo completo:

1. **`GET {{baseUrl}}/core/perfil/`** → Confirma tu `rol`, `local` y `es_global`.
2. **`GET {{baseUrl}}/catalog/materiales/`** y **`GET {{baseUrl}}/catalog/unidades-medida/`** → Obtén IDs reales de materiales y unidades para usar en los payloads.
3. **`GET {{baseUrl}}/inventory/stocks/?local={{localId}}`** → Verifica la estructura paginada `{ count, next, previous, results }`.
4. **`POST {{baseUrl}}/inventory/lotes/`** → Crea un lote nuevo y anota su `id` de la respuesta `201`.
5. **`POST {{baseUrl}}/inventory/lotes/<id>/consumo/`** → Prueba descontar cantidad y verifica que devuelve `201` con el movimiento generado.
6. **`POST {{baseUrl}}/inventory/guias-transferencia/`** → Crea una guía en `BORRADOR`, luego prueba **`POST .../despachar/`** y **`POST .../recibir/`**.
7. **`GET {{baseUrl}}/inventory/alertas-stock/`** y **`GET {{baseUrl}}/inventory/valorizacion/`** → Verifica respuesta según los permisos de tu rol (si pruebas con rol `operario`, `valorizacion/` debe responder `403 Forbidden`).
8. **`GET {{baseUrl}}/core/locales/`** y **`GET {{baseUrl}}/core/usuarios/`** (con un usuario `admin`) → Verifica el alcance de locales, el listado de usuarios y los filtros `?rol=`, `?activo=`.
9. **`POST {{baseUrl}}/core/usuarios/`** → Crea un usuario no global con `local`; confirma que un `admin` sin `local` se guarda con `es_global: true`.
10. **`GET {{baseUrl}}/hr/trabajadores/`** → Con `admin` o `gerente`, crea un trabajador y luego **`POST {{baseUrl}}/hr/trabajador-locales/`** para asignarlo. Prueba **`POST .../marcar-principal/`** y verifica que solo quede una asignación activa con `es_principal: true`.

### Cómo probar endpoints futuros en Bruno
Cuando Backend anuncie un nuevo endpoint de otro módulo (por ejemplo `purchasing` o `pricing`):
1. Duplica una petición existente en Bruno (para mantener `{{baseUrl}}` y `Auth: Inherit`).
2. Cambia la URL al nuevo endpoint terminando siempre en `/`.
3. Si aún no conoces los campos exactos del body, envía primero un **`OPTIONS`** a esa URL para ver los métodos y campos permitidos por DRF, o prueba un `GET` para inspeccionar la estructura de `results[0]`.

