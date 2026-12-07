---
status: borrador
type: documento
tags:
  - frontend
  - react
  - estructura
  - especificacion
created: 2026-11-04
version: 0.4
---

# 08 Estructura del frontend

Cómo se organiza la SPA de DLL Sublimados en React + Vite + Tailwind CSS y cómo se mapea a los 11 módulos del backend. Estructura de repositorio general en [04 Arquitectura del monolito modular](04-arquitectura-del-monolito-modular.md); aquí va el detalle del `frontend/`.

## Stack

| Aspecto | Decisión |
| --- | --- |
| Framework | React 19+ con JavaScript |
| Empaquetado | Vite 5+ |
| Estilos | Tailwind CSS (config de tokens: colores por local, tipografía, componentes) |
| Server state | TanStack Query para caché y refetch de datos de la API |
| Estado local | Zustand (sesión: `auth`, `localActivo`, preferencias del usuario) |
| HTTP | Axios con interceptores (inyección de JWT, refresh automático, errores a toasts) |
| Formularios | React Hook Form + Zod (validación de medidas, tallas, montos multi-moneda) |
| PDF/impresión | Window print sobre vista de documento (las plantillas reales generan en `documents` del backend) |

## Árbol de carpetas

```
frontend/
├── vite.config.js               # proxy de /api al Django en dev
├── index.html
└── src/
    ├── main.jsx
    ├── app/
    │   ├── router.jsx           # rutas y guards de sesión y rol
    │   ├── layout/
    │   │   ├── AppShell.jsx     # sidebar + topbar
    │   │   ├── Sidebar.jsx      # nav segun permisos del usuario
    │   │   └── TopBar.jsx       # selector de local (si es global), tipo de cambio, usuario
    │   └── providers/           # AuthProvider, LocalProvider, QueryClient
    ├── services/
    │   ├── http.js              # axios base, interceptores de token
    │   └── auth.js              # login, refresh, logout
    ├── features/                # una carpeta por módulo del backend
    │   ├── auth/                # login, registro, perfil y configuración de usuario
    │   ├── auditoria/           # bitácora de usuarios, bitácora de stock, panel admin
    │   ├── catalogo/            # materiales, productos, servicios, UM y tallas
    │   ├── inventario/          # stock, lotes, transferencias
    │   ├── compras/             # proveedores, órdenes y recepción, comparador
    │   ├── produccion/          # órdenes, tablero de ruta, operaciones de máquina
    │   ├── ventas/              # clientes, pedidos, facturación
    │   ├── precios/             # matriz de precios (consulta y mantenimiento)
    │   ├── rrhh/                # trabajadores: cargo, locales, vinculo con login
    │   ├── documentos/          # generador y repositorio de documentos
    │   └── reportes/            # dashboard y reportes exportables
    ├── components/              # UI compartida
    ├── hooks/                   # useAuth, usePermisos, useLocalActivo, useTiposCambio
    └── styles/
```

Dentro de cada `feature/`, la convención es la misma para los 11 módulos:

```
features/inventario/
├── api/            # endpoints del módulo: funciones tipadas (getStock, crearLote...)
├── pages/          # pantallas: StockView, LotesView, TransferenciasView
├── components/     # componentes propios del módulo (TablaLotes, SelectorMedicion...)
├── hooks/          # queries/mutations del módulo (useLotesQuery, useTransferir)
└── types.ts        # tipos que espejan los modelos en español del backend
```

## Páginas por módulo (mapeo a los RF de [03 Requerimientos del sistema](03-requerimientos-del-sistema.md))

| Feature | Páginas | RF |
| --- | --- | --- |
| `auth` | Login, Registro (SignUp), Perfil y configuración de usuario | RF-01, RF-03 |
| `auditoria` | Movimientos de stock (libro operativo) y bitácoras append-only | RF-06–RF-09, RF-16 |
| `catalogo` | Materiales, Productos (+variantes), Servicios, UM y tallas | RF-10–RF-15 (RF-12 ext) |
| `inventario` | Stock por local: productos y materia prima; Lotes, Transferencias (solicitar/despachar/recibir), Niveles mínimos, Alertas, Consolidado y Valorización | RF-16–RF-24 |
| `compras` | Proveedores, Órdenes de compra, Recepción, Comparador de precios | RF-25–RF-29 |
| `produccion` | Materia prima operativa (lotes, consumo, desperdicio); Órdenes de producción, Tablero de ruta por paso, Máquina | RF-30–RF-35 |
| `ventas` | Pedidos abiertos, Ventas (facturadas/entregadas), Factura propia, Nota de entrega | RF-36–RF-43 |
| `precios` | Matriz de consulta (vendedor), Matriz de mantenimiento (admin) | RF-44–RF-47 |
| `rrhh` | Trabajadores (cargo, locales, login) — *nómina diferida* | RF-48 (RF-49–RF-51 diferidos) |
| `documentos` | Generador por tipo de documento, Repositorio con búsqueda | RF-52–RF-55 |
| `reportes` | Dashboard por rol, Reportes exportables | RF-56–RF-58 |

### Separación de materia prima y movimientos (Fase 1)
La materia prima se entiende en tres capas y cada una vive en un módulo:

| Capa | Módulo | Backend |
| --- | --- | --- |
| Definición (material, UM, categoría) | `catalogo` | `/catalog/materiales/`, `/catalog/unidades-medida/` |
| Saldo y lotes por local | `inventario` | `/inventory/stocks/?tipo=material`, `/inventory/lotes/` |
| Consumo y desperdicio | `produccion` | `/inventory/lotes/{id}/consumo/`, `.../marcar-desperdicio/` |

`inventario` conserva una vista de materia prima, pero es de **stock por local**, no el catálogo maestro (RF-17). Los productos terminados se consultan por variante en el mismo stock por local.

Los **movimientos de stock** se muestran en `auditoria` (`/auditoria/movimientos`) reutilizando `GET /inventory/movimientos/`. `MovimientoStock` sigue siendo el libro operativo del backend; las tablas append-only `BitacoraAccion` y `BitacoraStock` se exponen en la Fase 4.

### CRUD del catálogo y local activo (Fase 2 y Fase 5)

El catálogo maestro (`/catalogo`) ya permite escritura real sobre los endpoints de `catalog`:

| Acción | Endpoint | Rol |
| --- | --- | --- |
| Leer | `GET /catalog/{categorias,subcategorias,unidades-medida,tallas,materiales,productos,variantes,servicios}/` | todos |
| Crear | `POST /catalog/<recurso>/` | `admin`, `gerente` |
| Editar | `PATCH /catalog/<recurso>/{id}/` | `admin`, `gerente` |
| Eliminar | `DELETE /catalog/<recurso>/{id}/` (baja lógica `activo=False`) | `admin`, `gerente` |

La pantalla usa un único formulario declarativo (`ModalCatalogo`) para las ocho entidades y reactiva automáticamente un registro dado de baja cuando se vuelve a crear con la misma clave única (código, SKU o nombre + tipo). La columna «Categoría» de productos muestra la categoría raíz (`subcategoria.categoria.nombre`), no la subcategoría.

El **local activo** vive en `hooks/useLocalActivo.js` (Zustand, sin persistencia). `TopBar` lo renderiza una sola vez en `AppShell`: los usuarios globales pueden elegir cualquier local o «Todos los locales»; el resto queda fijado a su local. `useStockLocal`, `useLotes`, `useNivelesMinimos`, `useAlertasStock` y `useValorizacion` leen ese valor y reinician la paginación al cambiarlo. Catálogo es global y no depende del local; el stock consolidado se reserva a usuarios globales.

## Componentes UI compartidos (Tailwind)

| Componente | Uso |
| --- | --- |
| `DataTable` | listado paginado y filtrable con estados y acciones en row (stock, pedidos...) |
| `BadgeEstado` | estado de negocio (`en_produccion`, `en_transito`, `dañado`...) con color de paleta por estado |
| `ModalConfirm` | confirmaciones que exigen justificación (anulación de venta, desperdicio) |
| `SelectorMedicion` | cantidad + UM para consumos por medición (metro/metraje/talla) con validación |
| `SelectorLote` | búsqueda de lote por código y muestra de restante, bloquea si es insuficiente |
| `SelectorLocal` | filtro obligatorio; puede cambiar de local únicamente el usuario global |
| `MontoDobleMoneda` | monto en USD/Bs con el tipo de cambio del día |
| `TimelineEstados` | línea de progreso de la máquina de estados del pedido ([05 Flujos de proceso](05-flujos-de-proceso.md#flujo-3--ventas)) |
| `Sidebar` / `AppShell` | navegación por permisos; los módulos se ocultan cuando el usuario no tiene acceso |

## Reglas de comportamiento

1. **El selector del `local` activo** alimenta la consulta de todas las pantallas y se guarda en el store `useLocalActivo` (Zustand); por defecto el usuario entra al local que tiene asignado y solo los usuarios globales pueden cambiarlo o elegir «Todos».
2. Los estados de los pedidos se muestran como **badges y TimelineEstados**; la SPA solo bloquea botones, el estado real lo controla el backend ([04 Arquitectura del monolito modular](04-arquitectura-del-monolito-modular.md#reglas-de-modularidad-obligatorias-para-el-código)).
3. Toda escritura genera el mensaje de confirmación con detalle de lo que hará (p. ej. "consumir 1.8 m del lote PARR-0123, restante 8.2 m").
4. Nada de lógica de precios en el frontend: el precio lo calcula la API; si se pierde la conexión, se recalcula al reconectar.
5. Responsive desktop + tablet: el piso de producción usa formularios con elementos grandes, en modo táctil.
6. Nomenclatura: componentes `PascalCase`, hooks `useXxx`, servicios de API `moduloApi.ts`, tipos espejan las tablas de [06 Modelo de datos](06-modelo-de-datos.md).
7. TanStack Query mantiene caché e invalidación después de cada mutación, para pantallas rápidas y consistentes.

## Referencias

- [04 Arquitectura del monolito modular](04-arquitectura-del-monolito-modular.md)
- [06 Modelo de datos](06-modelo-de-datos.md)
- [Glosario](referencias/glosario-del-negocio.md)