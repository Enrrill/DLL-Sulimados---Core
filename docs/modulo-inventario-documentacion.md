# Documentación Resumida: Módulo de Inventario - Frontend

## 1. Introducción

El módulo de inventario es una aplicación completa para la gestión de productos terminados y materias primas en el sistema de sublimación. Este módulo permite a los usuarios crear, editar, eliminar y realizar ajustes de stock de manera eficiente y visual.

## 2. Objetivos del Módulo

- **Gestión de inventario**: Controlar productos terminados y materias primas
- **Control de stock**: Monitorear existencias con niveles mínimos configurables
- **Ajustes de existencias**: Registrar entradas y salidas rápidas
- **Filtrado y búsqueda**: Encontrar productos por descripción, categoría, color o estado de stock
- **Reporte de valor**: Calcular el valor total del inventario en tiempo real

## 3. Arquitectura del Módulo

### 3.1 Estructura de Archivos

```
frontend/src/features/inventario/
├── pages/
│   └── InventarioPage.jsx           # Página principal del módulo
├── hooks/
│   └── useInventario.js             # Gestión de estado y lógica del módulo
├── api/
│   ├── inventarioService.js         # Servicio de datos (CRUD)
│   └── mockData.js                  # Datos de prueba (temporal)
├── components/
│   ├── TablaInventario.jsx          # Tabla principal con paginación
│   ├── FiltrosInventario.jsx        # Barra de filtros
│   ├── ModalProducto.jsx            # Formulario de creación/edición
│   ├── ModalAjusteStock.jsx         # Modal para ajustes de stock
│   ├── ModalConfirmacion.jsx        # Modal de confirmación
│   ├── Modal.jsx                    # Componente base de modal
│   ├── BadgeStock.jsx               # Indicador visual de nivel de stock
│   ├── ColorDot.jsx                 # Punto de color visual
│   ├── CampoSelect.jsx              # Select personalizado
│   ├── CampoOpciones.jsx            # Componente de opciones
│   ├── TextField.jsx                # Campo de texto reutilizable
│   ├── Button.jsx                   # Botón reutilizable
│   └── Icono.jsx                    # Iconos SVG
└── utils/
    └── catalogos.js                 # Catálogos de colores, categorías, etc.
```

### 3.2 Componentes Principales

#### 3.2.1 InventarioPage (Página Principal)

Es el componente raíz que coordina toda la funcionalidad del módulo. Sus responsabilidades incluyen:

- **Cabecera**: Botones para "Ajustar stock" y "Nuevo producto/materia prima"
- **Pestañas**: Alternar entre "Productos" y "Materia prima" con contadores
- **Filtros**: Integración con FiltrosInventario
- **Tabla**: Integración con TablaInventario
- **Modales**: Renderizado condicional de modales según el estado

#### 3.2.2 useInventario (Hook Personalizado)

Gestiona todo el estado local del módulo:

- **Estado de pestaña**: "PRODUCTO" | "MATERIAL"
- **Filtros**: búsqueda, categoría, color, soloSinStock
- **Paginación**: página actual, filas por página (10)
- **Modales**: "nuevo", "editar", "ajuste", "confirmarEliminar"
- **Ítem seleccionado**: Para editar o eliminar
- **Funciones CRUD**: crearItem(), editarItem(), eliminarItem(), ajustarStock()

#### 3.2.3 inventarioService (Servicio)

Proporciona la capa de datos:

- **CRUD**: listarItems(), crearItem(), actualizarItem(), eliminarItem()
- **Ajustes de stock**: ajustarStock(id, delta, motivo)
- **Normalización**: normalizarItem() para convertir datos del backend
- **Mock**: Datos temporales hasta conectar con la API real

### 3.3 Flujo de Datos

```
Usuario → InventarioPage → useInventario → inventarioService → Backend
                                                    ↓
                                                  Mock Data
```

## 4. Funcionalidades Implementadas

### 4.1 Gestión de Productos y Materia Prima

#### Crear Producto/Material

1. Presionar botón "+ Nuevo producto" o "+ Nuevo material"
2. Seleccionar tipo de ítem (Producto terminado / Materia prima)
3. Ingresar descripción (mínimo 2 caracteres)
4. Seleccionar categoría y color
5. Especificar cantidad inicial, unidad de medida y stock mínimo
6. Definir precio unitario en USD
7. Guardar con validación en tiempo real

#### Editar Producto/Material

1. Click en botón de lápiz en la tabla
2. Precarga de datos en el formulario
3. Modificación de campos (excepto tipo de ítem)
4. Validación y guardado

#### Eliminar Producto/Material

1. Click en botón de papelera
2. Confirmación en modal
3. Eliminación lógica (activo = false)

### 4.2 Ajustes de Stock

#### Funcionalidad

- Registro rápido de entradas (+) y salidas (−)
- Selección de ítem de la lista completa
- Definición de motivo (Ajuste manual, Compra, Venta, etc.)
- Validación de stock suficiente para salidas
- Vista previa del stock resultante

#### Validaciones

- Cantidad mayor a 0
- Stock disponible para salidas
- Ítem seleccionado obligatorio
- Motivo seleccionado obligatorio

### 4.3 Filtros

#### Filtros Disponibles

- **Búsqueda**: Por descripción en tiempo real
- **Categoría**: Dropdown dinámico según tipo de ítem
- **Color**: Dropdown con puntos de color visual
- **Solo sin stock**: Checkbox para mostrar solo ítems con cantidad 0

#### Comportamiento

- Filtros aplicados simultáneamente
- Búsqueda insensible a mayúsculas/minúsculas
- Reset automático al cambiar pestaña
- Paginación ajustada automáticamente

### 4.4 Tabla de Inventario

#### Columnas

1. **Id**: Número correlativo en la página
2. **Descripción**: Nombre del producto/insumo
3. **Categoría**: Categoría de negocio
4. **Color**: Punto de color visual
5. **Cantidad**: Con indicador de nivel de stock
6. **Precio**: Precio unitario formateado
7. **Valor en stock**: Cálculo dinámico (cantidad × precio)
8. **Acciones**: Botones editar y eliminar

#### Indicadores Visuales

- **BadgeStock**: Indica nivel de stock (bajo, crítico, normal, alto)
- **ColorDot**: Punto de color para identificar visualmente
- **Valor total**: Suma del valor de todos los ítems filtrados

#### Paginación

- 10 filas por página por defecto
- Botones ← / → para navegar
- Indicador "página / total"
- Página segura tras filtros

## 5. Catálogos y Datos

### 5.1 Categorías por Tipo

**Productos:**
- Tazas
- Prendas
- Accesorios
- Vajilla
- Otros

**Materia Prima:**
- Papel
- Tinta
- Insumo
- Tela
- Otros

### 5.2 Colores Disponibles

Blanco, Negro, Rojo, Azul, Verde, Amarillo, Naranja, Rosa, Morado, Gris, Plateado, Dorado, Transparente, Cian, Magenta

### 5.3 Unidades de Medida

unidad, hoja, metro, litro, rollo, kg, gramo, caja

### 5.4 Motivos de Ajuste

Ajuste manual, Compra a proveedor, Venta, Producción, Merma, Devolución

### 5.5 Datos de Prueba

Incluye 15 productos y 5 materias primas con descripciones reales del negocio de sublimación.

## 6. Validaciones

### 6.1 Formulario de Creación/Edición

- Descripción: Obligatoria, 2-120 caracteres
- Tipo: Obligatorio (solo al crear)
- Categoría: Obligatoria y válida para el tipo
- Color: Obligatorio
- Cantidad: Obligatoria, numérica, ≥ 0
- Unidad de medida: Obligatoria
- Stock mínimo: Obligatorio, numérico, ≥ 0
- Precio: Obligatorio, numérico, ≥ 0

### 6.2 Ajuste de Stock

- Ítem: Obligatorio
- Dirección: Entrada o Salida
- Cantidad: Obligatoria, numérica, > 0
- Motivo: Obligatorio
- Stock disponible: Validado para salidas

### 6.3 Validaciones de Negocio

- No hay stock suficiente para salida
- Ítem no encontrado
- Cantidad no negativa
- Precio no negativo

## 7. Notificaciones

### 7.1 Sistema de Avisos

- **Éxito**: Mensajes verdes al crear, editar, eliminar o ajustar
- **Peligro**: Mensajes rojos para errores
- **Duración**: 3.4 segundos para ajustes, 1 segundo para otros
- **Toast global**: Avisos visuales en toda la aplicación

### 7.2 Mensajes de Ejemplo

- "Taza personalizada 11 oz se agregó al inventario."
- "Entrada de 5 unidad · Ajuste manual · Taza personalizada 11 oz."
- "No se pudo agregar el ítem al inventario."
- "Selecciona un ítem válido para ajustar."

## 8. Integración con Backend

### 8.1 Endpoints Previstos

```
GET    /api/v1/inventory/items/?tipo=PRODUCTO|MATERIAL
POST   /api/v1/inventory/items/
PATCH  /api/v1/inventory/items/{id}/
DELETE /api/v1/inventory/items/{id}/
POST   /api/v1/inventory/items/{id}/ajustar-stock/
```

### 8.2 Contrato de Datos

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
  "activo": true
}
```

### 8.3 Estado Actual

- El servicio usa datos mock en memoria
- Los imports de `http` están comentados
- Se prepara la estructura para integración real
- No hay endpoints de catálogo todavía

## 9. Buenas Prácticas Implementadas

### 9.1 Código

- **Componentización**: División clara en componentes reutilizables
- **Custom Hooks**: useInventario centraliza la lógica
- **Servicio de Datos**: inventarioService separa datos de UI
- **Validación**: Zod + React Hook Form con errores en tiempo real
- **Normalización**: Conversión de tipos (string a number) en el servicio
- **Componentes Reutilizables**: TextField, Button, Modal base

### 9.2 UX/UI

- **Validación en tiempo real**: Feedback inmediato al usuario
- **Indicadores visuales**: Badges de stock, puntos de color
- **Paginación**: Manejo eficiente de listas grandes
- **Filtros dinámicos**: Categorías y colores cambian según tipo
- **Confirmación de acciones**: Modales de confirmación antes de eliminar
- **Vista previa**: Stock resultante antes de confirmar ajuste

### 9.3 Accesibilidad

- **Aria labels**: Etiquetas para lectores de pantalla
- **Focus visible**: Bordes claros en elementos interactivos
- **Contraste**: Colores con buen contraste
- **Navegación por teclado**: Soporte completo

## 10. Mejoras Futuras

### 10.1 Backend

- Implementar endpoints REST conforme al contrato
- Crear endpoints de catálogo (colores, categorías, unidades)
- Implementar registro de movimientos de stock
- Agregar filtros avanzados (rango de fechas, rango de precio)

### 10.2 Frontend

- Carga paginada de datos (infinite scroll)
- Exportación de reportes (Excel, PDF)
- Búsqueda avanzada con operadores (AND, OR, NOT)
- Historial de movimientos de stock
- Alertas de stock bajo por email
- Gráficos de tendencias de stock

## 11. Referencias

### 11.1 Normas APA (7ma edición)

- American Psychological Association. (2020). *Publication manual of the American Psychological Association* (7th ed.). https://doi.org/10.1037/0000165-000

### 11.2 Recursos del Proyecto

- **Rama**: feature/modulo-productos
- **Stack**: React 19 + Vite + Tailwind CSS v4 + JavaScript
- **Documentación**: docs/ (Vault de documentación técnica)
- **Commit Convention**: Conventional Commits

## 12. Conclusión

El módulo de inventario implementado en la rama feature/modulo-productos proporciona una solución completa para la gestión de productos terminados y materias primas. La arquitectura modular, el código limpio y las buenas prácticas de UX/UI garantizan una base sólida para la integración con el backend y futuras expansiones.

---

**Fecha de elaboración**: 30 de noviembre de 2026
**Versión**: 1.0
**Autor**: Equipo de Desarrollo Frontend
