/**
 * catalogos.js — Catálogos de apoyo para los formularios de Inventario.
 *
 * Centraliza las opciones que se repiten en los modales (colores, categorías,
 * unidades de medida y motivos de ajuste) para que el formulario de creación,
 * el de edición y el de ajuste de stock trabajen con los mismos valores.
 *
 * IMPORTANTE: estos catálogos son temporales. En el Paso 4 se reemplazarán por
 * los endpoints de catálogo que exponga el backend.
 */

/** Colores disponibles con su valor CSS para el punto visual (ColorDot). */
export const COLORES = [
  { nombre: "Blanco", hex: "#E5E7EB" },
  { nombre: "Negro", hex: "#1C1A26" },
  { nombre: "Rojo", hex: "#C42B3C" },
  { nombre: "Azul", hex: "#2563EB" },
  { nombre: "Verde", hex: "#15803D" },
  { nombre: "Amarillo", hex: "#F5A524" },
  { nombre: "Naranja", hex: "#EA580C" },
  { nombre: "Rosa", hex: "#DB2777" },
  { nombre: "Morado", hex: "#6F2DBD" },
  { nombre: "Gris", hex: "#6B7280" },
  { nombre: "Plateado", hex: "#9CA3AF" },
  { nombre: "Dorado", hex: "#CA8A04" },
  { nombre: "Transparente", hex: "#D1D5DB" },
  { nombre: "Cian", hex: "#06B6D4" },
  { nombre: "Magenta", hex: "#DB2777" },
];

/** Categorías sugeridas según el tipo de ítem. */
export const CATEGORIAS_POR_TIPO = {
  PRODUCTO: ["Tazas", "Prendas", "Accesorios", "Vajilla", "Otros"],
  MATERIAL: ["Papel", "Tinta", "Insumo", "Tela", "Otros"],
};

/** Unidades de medida admitidas por el inventario. */
export const UNIDADES_MEDIDA = [
  "unidad",
  "hoja",
  "metro",
  "litro",
  "rollo",
  "kg",
  "gramo",
  "caja",
];

/** Motivos rápidos para un ajuste de existencias. */
export const MOTIVOS_AJUSTE = [
  "Ajuste manual",
  "Compra a proveedor",
  "Venta",
  "Producción",
  "Merma",
  "Devolución",
];

/** Devuelve el hex asociado a un nombre de color (fallback gris claro). */
export function hexDeColor(nombre) {
  return COLORES.find((color) => color.nombre === nombre)?.hex ?? "#E5E7EB";
}

/** Etiqueta legible del tipo de ítem. */
export function etiquetaTipo(tipo) {
  return tipo === "MATERIAL" ? "Materia prima" : "Producto terminado";
}
