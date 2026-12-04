/**
 * inventarioLegacyService.js — Compatibilidad temporal con la vista anterior.
 *
 * La vista de Inventario de esta rama todavía usa el modelo plano de ítems
 * (producto/material) de la primera versión del módulo. La API real actual
 * NO expone `/inventory/items/` ni ajuste manual de stock por producto, por
 * lo que este archivo:
 *
 *   - Solo trabaja en memoria con `mockData.js` cuando `VITE_AUTH_MOCK=true`.
 *   - No realiza ninguna petición HTTP.
 *   - No implementa ajuste manual de stock.
 *
 * El servicio real vive en `inventarioService.js` (lotes, guías, movimientos,
 * niveles mínimos, alertas, consolidado y valorización). Cuando el Paso 3
 * migre `InventarioPage` a catálogo + variantes, este archivo se eliminará.
 *
 * NO usar en código nuevo.
 */

import { MATERIALES_MOCK, PRODUCTOS_MOCK } from "./mockData";
import { hexDeColor } from "../utils/catalogos";

const USA_MOCK = import.meta.env.VITE_AUTH_MOCK === "true";

/** Error de la vista legacy. */
export class ErrorInventario extends Error {
  constructor(mensaje, codigo = "ERROR_INVENTARIO") {
    super(mensaje);
    this.name = "ErrorInventario";
    this.codigo = codigo;
  }
}

const calcularValorStockMock = (cantidad, precio) =>
  (Math.round((Number(cantidad) || 0) * (Number(precio) || 0) * 100) / 100).toFixed(2);

const conValorStockMock = (item) => ({
  ...item,
  valor_stock:
    item.valor_stock ?? calcularValorStockMock(item.cantidad, item.precio),
});

let productos = USA_MOCK ? PRODUCTOS_MOCK.map(conValorStockMock) : [];
let materiales = USA_MOCK ? MATERIALES_MOCK.map(conValorStockMock) : [];

let secuenciaId = Date.now();
const siguienteId = () => (secuenciaId += 1);

const copiar = (item) => ({ ...item });

/** Normaliza un ítem del almacén mock (solo para la vista anterior). */
export function normalizarItem(item) {
  const valorStock = item.valor_stock ?? item.valor_en_stock ?? "0.00";
  return {
    ...item,
    color_hex: item.color_hex ?? hexDeColor(item.color),
    cantidad: Number(item.cantidad) || 0,
    stock_minimo: Number(item.stock_minimo) || 0,
    precio:
      typeof item.precio === "string"
        ? item.precio
        : Number(item.precio ?? 0).toFixed(2),
    valor_stock:
      typeof valorStock === "string"
        ? valorStock
        : Number(valorStock ?? 0).toFixed(2),
  };
}

function localizarMock(id) {
  let indice = materiales.findIndex((item) => Number(item.id) === Number(id));
  if (indice >= 0) return { lista: materiales, indice };

  indice = productos.findIndex((item) => Number(item.id) === Number(id));
  if (indice >= 0) return { lista: productos, indice };

  return null;
}

const errorMigracion = () =>
  new ErrorInventario(
    "La gestión de inventario cambió a lotes y variantes. Esta pantalla se actualizará en el próximo paso.",
    "MIGRACION_PENDIENTE"
  );

/** Indica si la vista legacy opera con datos simulados. */
export const esModoMock = () => USA_MOCK;

/** Copia inicial del almacén mock para hidratar el hook sin parpadeo. */
export function obtenerItemsIniciales() {
  if (!USA_MOCK) return { productos: [], materiales: [] };

  return {
    productos: productos.map((item) => normalizarItem(copiar(item))),
    materiales: materiales.map((item) => normalizarItem(copiar(item))),
  };
}

/** Lista los ítems del almacén mock (sin llamadas HTTP). */
export async function listarItems({ tipo } = {}) {
  if (!USA_MOCK) return [];

  const todos = [...productos, ...materiales];
  const filtrados = tipo ? todos.filter((item) => item.tipo === tipo) : todos;
  return filtrados.map((item) => normalizarItem(copiar(item)));
}

/** Crea un ítem en el almacén mock. En modo real la vista ya no aplica. */
export async function crearItem(datos) {
  if (!USA_MOCK) throw errorMigracion();

  const tipo = datos.tipo === "MATERIAL" ? "MATERIAL" : "PRODUCTO";
  const nuevo = normalizarItem(
    conValorStockMock({
      ...datos,
      tipo,
      id: siguienteId(),
      activo: true,
      color_hex: datos.color_hex ?? hexDeColor(datos.color),
    })
  );

  if (nuevo.tipo === "MATERIAL") {
    materiales = [...materiales, nuevo];
  } else {
    productos = [...productos, nuevo];
  }

  return copiar(nuevo);
}

/** Actualiza un ítem del almacén mock. En modo real la vista ya no aplica. */
export async function actualizarItem(id, datos) {
  if (!USA_MOCK) throw errorMigracion();

  const ubicacion = localizarMock(id);
  if (!ubicacion) {
    throw new ErrorInventario(
      "No se encontró el ítem que deseas editar.",
      "NO_ENCONTRADO"
    );
  }

  const existente = ubicacion.lista[ubicacion.indice];
  const cantidadSiguiente = datos.cantidad ?? existente.cantidad;
  const precioSiguiente = datos.precio ?? existente.precio;

  const actualizado = normalizarItem({
    ...existente,
    ...datos,
    id: existente.id,
    tipo: existente.tipo,
    color_hex: datos.color_hex ?? hexDeColor(datos.color ?? existente.color),
    valor_stock: calcularValorStockMock(cantidadSiguiente, precioSiguiente),
  });

  ubicacion.lista[ubicacion.indice] = actualizado;
  return copiar(actualizado);
}

/** Elimina un ítem del almacén mock. En modo real la vista ya no aplica. */
export async function eliminarItem(id) {
  if (!USA_MOCK) throw errorMigracion();

  const ubicacion = localizarMock(id);
  if (!ubicacion) {
    throw new ErrorInventario(
      "No se encontró el ítem que deseas eliminar.",
      "NO_ENCONTRADO"
    );
  }

  const [eliminado] = ubicacion.lista.splice(ubicacion.indice, 1);
  return copiar(eliminado);
}
