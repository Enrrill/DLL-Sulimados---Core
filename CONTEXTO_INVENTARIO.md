# CONTEXTO_INVENTARIO.md
> Archivo de memoria persistente para el módulo Inventario/Productos (Frontend).
> Actualizado al finalizar cada paso del plan de trabajo.
> Si lees esto en una sesión nueva, arranca exactamente desde la última tarea marcada como `[x]`.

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
| `Aviso.jsx` | Toast flotante abajo-centro. Se activa con `useAviso((s) => s.mostrar)(texto)`. |
| `Icono.jsx` | SVG inline estilo Feather. Props: `nombre`, `tamano` (default 20), `className`. |
| `FormMessage.jsx` | Mensaje de formulario. |

### Layout y estructura de navegación existente
- **AppShell** (`src/app/layout/AppShell.jsx`): `Sidebar + <main> px-10 pt-7 pb-12 + Aviso`.
- **CabeceraPagina** (exportada desde AppShell): `<header>` con `<h1>` a la izquierda y `children` como botones a la derecha.
- **Sidebar** (`src/app/layout/Sidebar.jsx`): Fondo `bg-menu` (#3a1574). Ítem activo = `bg-marca` (#6f2dbd). El módulo `inventario` ya aparece en `MODULOS` (sin `ruta`, actualmente muestra "en desarrollo").
- **Router** (`src/app/router.jsx`): Solo tiene registrada la ruta `/` (DashboardPage). La ruta `/inventario` debe agregarse aquí.

### Hooks compartidos
| Hook | Descripción |
|---|---|
| `src/hooks/useAuth.js` | Store Zustand de sesión JWT. `useAuth((s) => s.usuario)` → datos del usuario. |
| `src/hooks/useAviso.js` | Toast. `useAviso((s) => s.mostrar)(texto, duracion?)`. |

### Utilidades
- `src/utils/formato.js`: `dinero(n, moneda)`, `cantidad(n)`, `plural(n, uno, varios)`, `aFecha`, `fechaCorta`, `diasHasta`.

---

## 2. Rutas exactas del módulo Inventario

```
frontend/src/features/inventario/
├── api/
│   └── inventarioApi.js        ← PASO 4: capa de servicios HTTP
├── components/
│   ├── TablaInventario.jsx      ← PASO 2
│   ├── FiltrosInventario.jsx    ← PASO 2
│   ├── BadgeStock.jsx           ← PASO 2 (badge visual de cantidad)
│   ├── ColorDot.jsx             ← PASO 2 (punto circular de color)
│   ├── ModalProducto.jsx        ← PASO 3 (nuevo + editar)
│   └── ModalAjusteStock.jsx     ← PASO 3
├── hooks/
│   └── useInventario.js         ← PASO 2/3 (queries + mutations + estado local)
└── pages/
    └── InventarioPage.jsx       ← PASO 2 (vista principal)
```

Archivos del repositorio que deben **modificarse** (mínimos, con cuidado):
- `frontend/src/app/router.jsx` → agregar `<Route path="/inventario" element={<InventarioPage />} />`
- `frontend/src/app/layout/Sidebar.jsx` → agregar `ruta: "/inventario"` al objeto del módulo `inventario` en `MODULOS`.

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

---

## 6. Checklist de tareas Trello

- [x] 1. Revisar el diseño y la estructura visual general del sistema.
- [x] 2. Definir la estructura de navegación del módulo Inventario.
- [x] 3. Diseñar la vista principal del inventario.
- [x] 4. Crear listado visual de productos e insumos.
- [ ] 5. Diseñar formulario de registro de productos.
- [ ] 6. Diseñar formulario de edición de productos.
- [x] 7. Mostrar información de existencias.
- [x] 8. Mostrar unidades de medida.
- [x] 9. Incorporar búsqueda de productos.
- [x] 10. Incorporar filtros en el listado.
- [x] 11. Diseñar indicadores visuales de bajo inventario.
- [ ] 12. Implementar validaciones de formularios.
- [ ] 13. Mostrar mensajes de éxito y error.
- [ ] 14. Crear componentes reutilizables.
- [ ] 15. Preparar consumo de endpoints del Backend.
- [ ] 16. Coordinar estructura de datos con Backend y Base de Datos.
- [ ] 17. Verificar funcionamiento de las interfaces.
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

### PASO 3 — Pendiente
Archivos a crear:
- `frontend/src/features/inventario/components/ModalProducto.jsx`
- `frontend/src/features/inventario/components/ModalAjusteStock.jsx`
- `frontend/src/features/inventario/components/ModalConfirmacion.jsx`

### PASO 4 — Pendiente
Archivos a crear:
- `frontend/src/features/inventario/api/inventarioApi.js`
