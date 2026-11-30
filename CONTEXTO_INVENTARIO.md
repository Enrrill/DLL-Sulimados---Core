# CONTEXTO_INVENTARIO.md
> Archivo de memoria persistente para el módulo Inventario/Productos (Frontend).
> Actualizado al finalizar cada paso del plan de trabajo.
> Si lees esto en una sesión nueva, arranca exactamente desde la última tarea marcada como `[x]`.

---

## 0. ESTADO ACTUAL

- **Paso completado:** Paso 4 (Módulo listo para pruebas)
- **Siguiente paso pendiente:** Ninguno de desarrollo. Queda la tarea 18 (presentar evidencia del módulo).
- **Alcance del paso:** Servicio API centralizado, contrato de datos documentado y revisión estática del módulo.
- **Checklist:** 17/18 tareas completadas.
- **Rama de trabajo:** `feature/modulo-productos`.

### Archivos nuevos del Paso 4
- `frontend/src/features/inventario/api/inventarioService.js`

### Archivos modificados del Paso 4
- `frontend/src/features/inventario/hooks/useInventario.js`
- `frontend/src/features/inventario/api/mockData.js` (comentario de cabecera)
- `frontend/src/features/inventario/utils/catalogos.js` (comentario de cabecera)
- `CONTEXTO_INVENTARIO.md`

---

## 1. Resumen técnico del repositorio

### Stack tecnológico
| Aspecto | Decisión |
|---|---|
| **Framework UI** | React 19 + JavaScript (sin TypeScript) |
| **Empaquetado** | Vite 8 |
| **Estilos** | Tailwind CSS v4 (`@import "tailwindcss";` en `src/index.css`) |
| **Server state** | TanStack Query v5 (`@tanstack/react-query`) |
| **Estado local/global** | Zustand v5 |
| **HTTP** | Axios 1 con interceptores JWT (archivo `src/services/http.js`) |
| **Formularios** | React Hook Form 7 + Zod 4 |
| **Router** | React Router DOM v7 |
| **Linter** | OxLint |
| **Fuente** | Geist Variable (`@fontsource-variable/geist`) |
| **Node requerido** | 20+ |

### Paleta de colores y tokens CSS (`frontend/src/index.css`)
```css
/* Marca principal */
--color-marca:        #6f2dbd   /* morado principal */
--color-marca-hover:  #5f25a5
--color-marca-activo: #511f8d
--color-marca-foco:   #9a6fe2
--color-marca-fondo:  #f1eafb

/* Superficies y texto */
--color-fondo:            #f5f4f9   /* fondo de página */
--color-superficie:       #ffffff   /* tarjetas/paneles */
--color-superficie-suave: #faf9fd
--color-chip:             #efedf5
--color-texto:            #1c1a26
--color-texto-secundario: #5a566c
--color-icono:            #76728a
--color-borde:            #dddbe6
--color-borde-fuerte:     #908aa2

/* Estados */
--color-peligro:      #c42b3c   /* rojo — stock agotado, errores */
--color-peligro-fondo:#fdf1f2
--color-alerta:       #b45309   /* ámbar — bajo stock, advertencias */
--color-alerta-fondo: #fef3c7
--color-exito:        #15803d   /* verde — éxito */
--color-exito-fondo:  #e8f6ec
--color-info:         #1d5fb8
--color-info-fondo:   #eaf1fb

/* Menú lateral */
--color-menu:         #3a1574   /* fondo sidebar oscuro */
--color-menu-texto:   #d9cdf2
--color-acento:       #f5a524   /* naranja/dorado — badges de notificación */

/* Radios y sombras */
--radius-campo:   8px
--radius-tarjeta: 12px
--shadow-tarjeta: 0 1px 2px 0 rgb(53 21 97 / 0.04), 0 2px 8px -2px rgb(53 21 97 / 0.06)
```

### Tipografía
- Fuente: **Geist Variable** (cargada con `@fontsource-variable/geist`).
- Clase base body: `font-sans text-sm text-texto antialiased`.

### Componentes base ya existentes (en `frontend/src/components/`)
| Archivo | Descripción |
|---|---|
| `Button.jsx` | Botón del sistema. Props: `variant` ("primary"=morado / "secondary"=blanco con borde), `inline`, `loading`, `loadingText`. |
| `TextField.jsx` | Campo de texto con soporte de icono, error accesible. Compatible con `register()` de RHF. |
| `PasswordField.jsx` | Variante de TextField para contraseñas con toggle de visibilidad. |
| `Panel.jsx` | Caja blanca con título (`titulo`, `extra`, `className`). Incluye `EstadoVacio`. |
| `Aviso.jsx` | Toast flotante abajo-centro con tonos `info` (oscuro), `exito`, `alerta` y `peligro`. Se activa con `useAviso((s) => s.mostrar)(texto, { tono })`. |
| `Icono.jsx` | SVG inline estilo Feather. Props: `nombre`, `tamano` (default 20), `className`. |
| `FormMessage.jsx` | Mensaje de formulario. |

### Layout y estructura de navegación existente
- **AppShell** (`src/app/layout/AppShell.jsx`): `Sidebar + <main> px-10 pt-7 pb-12 + Aviso`.
- **CabeceraPagina** (exportada desde AppShell): `<header>` con `<h1>` a la izquierda y `children` como botones a la derecha.
- **Sidebar** (`src/app/layout/Sidebar.jsx`): Fondo `bg-menu` (#3a1574). Ítem activo = `bg-marca` (#6f2dbd). El módulo `inventario` apunta a `/inventario`.
- **Router** (`src/app/router.jsx`): Rutas registradas: `/login`, `/` (DashboardPage) y `/inventario` (InventarioPage), todas dentro de `RutaProtegida` + `AppShell`.

### Hooks compartidos
| Hook | Descripción |
|---|---|
| `src/hooks/useAuth.js` | Store Zustand de sesión JWT. `useAuth((s) => s.usuario)` → datos del usuario. |
| `src/hooks/useAviso.js` | Toast. `useAviso((s) => s.mostrar)(texto, { tono, duracion })`; tonos: `info`, `exito`, `alerta`, `peligro`. |

### Utilidades
- `src/utils/formato.js`: `dinero(n, moneda)`, `cantidad(n)`, `plural(n, uno, varios)`, `aFecha`, `fechaCorta`, `diasHasta`.

---

## 2. Rutas exactas del módulo Inventario

```
frontend/src/features/inventario/
├── api/
│   ├── mockData.js              ← PASO 2 (datos de prueba usados por el servicio)
│   └── inventarioService.js     ← PASO 4 (CRUD + ajuste de stock + contrato API)
├── components/
│   ├── TablaInventario.jsx      ← PASO 2
│   ├── FiltrosInventario.jsx    ← PASO 2
│   ├── BadgeStock.jsx           ← PASO 2 (badge visual de cantidad)
│   ├── ColorDot.jsx             ← PASO 2 (punto circular de color)
│   ├── Modal.jsx                ← PASO 3 (contenedor reutilizable de diálogos)
│   ├── CampoSelect.jsx          ← PASO 3 (select reutilizable con error)
│   ├── CampoOpciones.jsx        ← PASO 3 (opciones segmentadas reutilizables)
│   ├── ModalProducto.jsx        ← PASO 3 (nuevo + editar)
│   ├── ModalAjusteStock.jsx     ← PASO 3 (entradas/salidas)
│   └── ModalConfirmacion.jsx    ← PASO 3 (confirmación antes de eliminar)
├── hooks/
│   └── useInventario.js         ← PASO 2/3 (estado local + CRUD simulado + toasts)
├── utils/
│   └── catalogos.js             ← PASO 3 (colores, categorías, unidades, motivos)
└── pages/
    └── InventarioPage.jsx       ← PASO 2/3 (vista principal + modales)
```

Archivos del repositorio ya modificados en el Paso 2 (no volver a tocar):
- `frontend/src/app/router.jsx` → ruta `/inventario` registrada.
- `frontend/src/app/layout/Sidebar.jsx` → `ruta: "/inventario"` en `MODULOS`.

---

## 3. Reglas de Git Flow del equipo (para el agente de relevo)

- **Rama activa:** `feature/modulo-productos` (siempre trabajar aquí).
- **PROHIBIDO** hacer commit o push directo a `main`, `testeo` o `develop`.
- Todo cambio entra por **Pull Request** de `feature/modulo-productos` → `develop`.
- El PR lo revisa y aprueba exclusivamente el **Grupo de Gestión**.
- Antes del PR: `git pull origin develop` y resolver conflictos localmente.

**Convención de commits (Conventional Commits):**
```
<tipo>(<ámbito>): <título en imperativo, minúscula, sin punto final>

- <cambio 1>
- <cambio 2>

Refs: RF-XX
```
- **Tipos válidos:** `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `style`, `build`, `ci`, `chore`, `revert`.
- **Ámbito para este módulo:** `inventario` o `frontend`.

---

## 4. Descripción textual completa de la interfaz de referencia (Figma)

> Para agentes sin visión que no puedan ver el prototipo adjunto.

### Encabezado de página
- **Título h1:** "Inventario" (alineado a la izquierda, `text-[28px] font-semibold`).
- **Botones** (alineados a la derecha, en la misma fila):
  - `variant="secondary"` con icono de ajuste: **"Ajustar stock"** → abre modal de ajuste de stock.
  - `variant="primary"` con icono `+`: **"+ Nuevo producto"** → abre modal de creación.

### Pestañas de navegación (justo debajo del encabezado)
- **"Productos"** con contador dinámico (ej. `6`) — pestaña activa por defecto.
- **"Materia prima"** con contador dinámico (ej. `11`) — alterna la tabla a insumos/materias primas.
- Estilo activo: borde inferior morado (`border-b-2 border-marca`) + texto en color marca.
- Estilo inactivo: texto `text-texto-secundario`.

### Barra de filtros (debajo de las pestañas, en una fila)
- **Buscador:** input con placeholder "Descripción del producto". Filtra en tiempo real.
- **Selector "Categoría":** `<select>` con opción "Todas" + categorías dinámicas. Ancho ~160px.
- **Selector "Color":** `<select>` con opción "Todos" + colores disponibles. Ancho ~140px.
- **Casilla "Solo sin stock":** checkbox que filtra solo los ítems con `cantidad === 0`.

### Tabla principal
Columnas en este orden:
| Col | Cabecera | Contenido |
|---|---|---|
| 1 | `Id` | Número correlativo de la fila visible (1, 2, 3…). |
| 2 | `Descripción` | Nombre del producto/insumo. |
| 3 | `Categoría` | Nombre de la categoría (ej. "Tazas", "Prendas", "Accesorios"). |
| 4 | `Color` | Punto circular (`w-3 h-3 rounded-full`) con el color real + texto del nombre del color. |
| 5 | `Cantidad` | Número de existencias + badge visual: **normal** si ≥ stock_mínimo, **ámbar** (`bg-alerta-fondo text-alerta`) si 0 < cantidad < stock_mínimo, **rojo** (`bg-peligro-fondo text-peligro`) si cantidad === 0. |
| 6 | `Precio` | Precio unitario en dólares, formato `$ 45,00`. |
| 7 | `Valor en stock` | `cantidad × precio`, misma moneda, mismo formato. |
| 8 | Acciones | Dos botones de icono por fila: ✏️ (editar) → abre modal de edición; 🗑️ (eliminar) → pide confirmación antes de borrar. |

### Pie de tabla
- **"Valor total: $ X.XXX,XX"** — suma dinámica de todos los "Valor en stock" del filtro activo.
- **Paginación:** botones `←` y `→` + indicador `página / total` (ej. `3/5`). Muestra 10 filas por página.

---

## 5. Contrato de datos JSON esperado (a coordinar con Backend y Base de Datos)

```json
{
  "id": 1,
  "descripcion": "Taza personalizada 11 oz",
  "tipo": "PRODUCTO",
  "categoria": "Tazas",
  "color": "Blanco",
  "color_hex": "#FFFFFF",
  "cantidad": 28,
  "unidad_medida": "unidad",
  "stock_minimo": 5,
  "precio": "45.00",
  "activo": true
}
```
- `tipo`: `"PRODUCTO"` | `"MATERIAL"` (distingue las pestañas).
- `cantidad`: entero o decimal (el backend envía `DecimalField` como texto → usar `Number()`).
- `precio`: string decimal (ídem).
- `stock_minimo`: referencia para los badges de bajo stock.

> Este contrato está implementado y documentado en `frontend/src/features/inventario/api/inventarioService.js`, único punto de acceso a los datos del módulo. `normalizarItem()` convierte `cantidad` y `stock_minimo` a número y conserva `precio` como string decimal.

### Equivalencia con la base de datos (app `inventory`)

| Campo del frontend | Modelo / campo del backend |
|---|---|
| `tipo = "MATERIAL"` | `catalog.Material` + `inventory.Stock` |
| `tipo = "PRODUCTO"` | `catalog.VarianteProducto` + `inventory.Stock` |
| `cantidad` | `inventory.Stock.cantidad_disponible` (`decimal_places=4`) |
| `stock_minimo` | `inventory.NivelMinimo.cantidad_minima_alerta` |
| ajuste de stock | `inventory.MovimientoStock` (`ENTRADA` / `SALIDA`) |
| `color_hex` | No se persiste: se deriva de `color` en el frontend. |

### Endpoints REST previstos (prefijo `/api/v1`, app `inventory`)

| Método | Ruta | Uso | Respuesta |
|---|---|---|---|
| `GET` | `/inventory/items/?tipo=PRODUCTO\|MATERIAL` | Listar ítems | `Item[]` o `{ "results": Item[] }` |
| `POST` | `/inventory/items/` | Crear ítem | `201 Item` |
| `PATCH` | `/inventory/items/{id}/` | Editar ítem | `200 Item` |
| `DELETE` | `/inventory/items/{id}/` | Eliminar (borrado lógico) | `204` |
| `POST` | `/inventory/items/{id}/ajustar-stock/` | Entrada/salida | `200 Item` |

Cuerpo del ajuste: `{ "cantidad": -3, "motivo": "Venta" }` (cantidad con signo).

> `backend/apps/inventory/urls.py` todavía no expone rutas. Mientras tanto el servicio responde desde `mockData.js` en memoria y las llamadas HTTP quedan comentadas dentro de cada función con la marca `INTEGRACIÓN REAL`.

---

## 6. Checklist de tareas Trello

- [x] 1. Revisar el diseño y la estructura visual general del sistema.
- [x] 2. Definir la estructura de navegación del módulo Inventario.
- [x] 3. Diseñar la vista principal del inventario.
- [x] 4. Crear listado visual de productos e insumos.
- [x] 5. Diseñar formulario de registro de productos.
- [x] 6. Diseñar formulario de edición de productos.
- [x] 7. Mostrar información de existencias.
- [x] 8. Mostrar unidades de medida.
- [x] 9. Incorporar búsqueda de productos.
- [x] 10. Incorporar filtros en el listado.
- [x] 11. Diseñar indicadores visuales de bajo inventario.
- [x] 12. Implementar validaciones de formularios.
- [x] 13. Mostrar mensajes de éxito y error.
- [x] 14. Crear componentes reutilizables.
- [x] 15. Preparar consumo de endpoints del Backend.
- [x] 16. Coordinar estructura de datos con Backend y Base de Datos.
- [x] 17. Verificar funcionamiento de las interfaces.
- [ ] 18. Presentar evidencia del módulo desarrollado.

---

## 7. Log de archivos creados/modificados por paso

### PASO 1 — Completado ✅
- [x] Creado `CONTEXTO_INVENTARIO.md` (este archivo) en la raíz del proyecto.
- Ningún archivo del frontend fue modificado todavía.

### PASO 2 — Completado ✅
Archivos creados:
- `frontend/src/features/inventario/api/mockData.js` — 12 productos + 11 materiales realistas de sublimación, funciones `categoriasUnicas()` y `coloresUnicos()`.
- `frontend/src/features/inventario/components/BadgeStock.jsx` — Badge con 3 niveles (normal / bajo-ámbar / agotado-rojo).
- `frontend/src/features/inventario/components/ColorDot.jsx` — Punto circular con `color_hex` real + nombre de texto.
- `frontend/src/features/inventario/components/FiltrosInventario.jsx` — Buscador + selectores Categoría/Color + checkbox "Solo sin stock".
- `frontend/src/features/inventario/components/TablaInventario.jsx` — Tabla paginada con 7 columnas + pie con Valor total.
- `frontend/src/features/inventario/hooks/useInventario.js` — Estado completo: filtros, paginación, pestañas, CRUD simulado, control de modales.
- `frontend/src/features/inventario/pages/InventarioPage.jsx` — Vista principal integrada.

Archivos modificados (mínimos):
- `frontend/src/app/router.jsx` → agregada ruta `path="/inventario"` con `<InventarioPage />`.
- `frontend/src/app/layout/Sidebar.jsx` → agregada propiedad `ruta: "/inventario"` al módulo inventario.

### PASO 3 — Completado ✅
Archivos creados:
- `frontend/src/features/inventario/utils/catalogos.js` — Catálogos de colores (nombre + hex), categorías por tipo, unidades de medida y motivos de ajuste; helpers `hexDeColor()` y `etiquetaTipo()`.
- `frontend/src/features/inventario/components/Modal.jsx` — Contenedor reutilizable de diálogos: overlay, cierre con Escape/clic fuera, bloqueo de scroll, cabecera y pie de acciones.
- `frontend/src/features/inventario/components/CampoSelect.jsx` — Select reutilizable con etiqueta, placeholder, `labelAside`, estado de error accesible y compatibilidad con `register()` de RHF.
- `frontend/src/features/inventario/components/CampoOpciones.jsx` — Grupo de opciones segmentadas reutilizable (tipo de ítem y entrada/salida).
- `frontend/src/features/inventario/components/ModalProducto.jsx` — Formulario de creación/edición con React Hook Form + Zod; permite producto terminado o materia prima y precarga los datos al editar.
- `frontend/src/features/inventario/components/ModalAjusteStock.jsx` — Entradas/salidas rápidas de productos y materia prima con selección de ítem, cantidad, motivo y vista previa del stock resultante.
- `frontend/src/features/inventario/components/ModalConfirmacion.jsx` — Confirmación destructiva reutilizable antes de eliminar una fila.

Archivos modificados:
- `frontend/src/features/inventario/hooks/useInventario.js` — CRUD conectado a los modales, `todosLosItems` expuesto para el ajuste, `color_hex` derivado y toasts de éxito/error.
- `frontend/src/features/inventario/pages/InventarioPage.jsx` — Montaje condicional de los tres modales y conexión con las acciones del hook.
- `frontend/src/hooks/useAviso.js` — Soporte de tonos (`info`, `exito`, `alerta`, `peligro`) manteniendo compatibilidad con `mostrar(texto, duracion)`.
- `frontend/src/components/Aviso.jsx` — Colores por tono y `role="alert"` para los avisos de error.
- `CONTEXTO_INVENTARIO.md` — Estado, checklist y log actualizados.

Validaciones implementadas:
- Descripción obligatoria (mín. 2 caracteres).
- Tipo, categoría, color y unidad de medida obligatorios; la categoría debe corresponder al tipo elegido.
- Cantidad inicial, stock mínimo y precio numéricos y no negativos.
- En ajustes de salida, la cantidad no puede superar el stock disponible.
- Mensajes de error junto a cada campo y toast de error al intentar enviar un formulario inválido.

### PASO 4 — Completado ✅ (Módulo listo para pruebas)

Archivos creados:
- `frontend/src/features/inventario/api/inventarioService.js` — Servicio único del módulo: `listarItems`, `crearItem`, `actualizarItem`, `eliminarItem` y `ajustarStock`, con almacén mock en memoria, `ErrorInventario`, `normalizarItem()` y el contrato JSON + endpoints documentados en la cabecera. Las llamadas `http` al backend quedan comentadas con la marca `INTEGRACIÓN REAL`.

Archivos modificados:
- `frontend/src/features/inventario/hooks/useInventario.js` — el CRUD y el ajuste delegan en el servicio; los errores de negocio (stock insuficiente, ítem inexistente) se muestran como toast de peligro. La API del hook y la vista no cambian.
- `frontend/src/features/inventario/api/mockData.js` — comentario de cabecera actualizado (el mock lo consume el servicio).
- `frontend/src/features/inventario/utils/catalogos.js` — comentario de cabecera actualizado (catálogos temporales hasta que el backend los exponga).
- `CONTEXTO_INVENTARIO.md` — estado, árbol, contrato, endpoints y checklist actualizados.

Revisión estática realizada:
- `node --check` OK en `inventarioService.js`, `useInventario.js`, `mockData.js` y `catalogos.js`.
- 37 importaciones relativas del módulo verificadas: todas resuelven a un archivo existente.
- Revisión manual de los 7 componentes JSX (etiquetas, props, cierre de formularios y modales); no se modificaron en este paso.
- Ruta `/inventario` registrada en `app/router.jsx` y enlazada desde el Sidebar.
- Sin referencias a `inventarioApi.js` ni imports sin usar dentro del módulo.

Cómo levantar la vista:
```bash
cd frontend
npm install
npm run dev
```
Abrir la URL que imprime Vite (por defecto `http://localhost:5173`) y entrar a `/inventario`.
Si el backend Django no está corriendo, crear `frontend/.env` con `VITE_AUTH_MOCK=true` e iniciar sesión con `admin` / `admin123` (login simulado de `src/services/auth.js`).

Trabajo futuro (cuando el backend publique los endpoints de `inventory`):
- Descomentar las llamadas `http` del servicio y retirar el bloque mock.
- Migrar `useInventario.js` a TanStack Query (`useQuery` + `useMutation`) con estados de carga/error.
- Reemplazar `mockData.js` y los catálogos temporales por respuestas de la API.
