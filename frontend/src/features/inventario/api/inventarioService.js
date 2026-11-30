/**
 * inventarioService.js — Servicio único de datos del módulo Inventario.
 *
 * Todas las operaciones de lectura y escritura del inventario pasan por aquí:
 * listar, crear, editar, eliminar y ajustar stock. Mientras el backend no
 * publique los endpoints, el servicio trabaja en memoria con los datos de
 * prueba de `mockData.js`, así que la interfaz sigue funcionando igual.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * CONTRATO DE DATOS (JSON) — a coordinar con Backend y Base de Datos
 * ─────────────────────────────────────────────────────────────────────────
 *
 * Ítem de inventario (producto terminado o materia prima):
 *
 *   {
 *     "id": 1,                                   // number, PK
 *     "descripcion": "Taza personalizada 11 oz", // string, 2..120 caracteres
 *     "tipo": "PRODUCTO",                        // "PRODUCTO" | "MATERIAL"
 *     "categoria": "Tazas",                      // string
 *     "color": "Blanco",                         // string
 *     "color_hex": "#E5E7EB",                    // string CSS (derivado de color)
 *     "cantidad": 28,                            // number (DRF: string decimal)
 *     "unidad_medida": "unidad",                 // string (código de UnidadMedida)
 *     "stock_minimo": 5,                         // number >= 0
 *     "precio": "45.00",                         // string decimal >= 0 (USD)
 *     "activo": true                             // boolean (borrado lógico)
 *   }
 *
 * Notas de integración:
 * - `cantidad` y `stock_minimo` viajan como string desde DRF (DecimalField);
 *   `normalizarItem()` los convierte a number antes de entregarlos a la UI.
 * - `precio` se conserva como string decimal para no perder precisión.
 * - `color_hex` no existe en la base de datos: se deriva de `color`.
 * - `id` se compara con Number() para tolerar respuestas donde llegue como texto.
 *
 * Mapeo con los modelos del backend (app `inventory` + `catalog`):
 *   tipo "MATERIAL" -> catalog.Material        + inventory.Stock
 *   tipo "PRODUCTO" -> catalog.VarianteProducto + inventory.Stock
 *   cantidad        -> inventory.Stock.cantidad_disponible
 *   stock_minimo    -> inventory.NivelMinimo.cantidad_minima_alerta
 *   ajuste          -> inventory.MovimientoStock (tipo ENTRADA / SALIDA)
 *
 * Endpoints REST previstos (prefijo /api/v1, app `inventory`):
 *   GET    /inventory/items/?tipo=PRODUCTO|MATERIAL -> Item[] | { results: Item[] }
 *   POST   /inventory/items/                        -> 201 Item
 *   PATCH  /inventory/items/{id}/                   -> 200 Item
 *   DELETE /inventory/items/{id}/                   -> 204 (borrado lógico)
 *   POST   /inventory/items/{id}/ajustar-stock/     -> 200 Item
 *          body: { "cantidad": -3, "motivo": "Venta" }  // cantidad con signo
 *
 * `backend/apps/inventory/urls.py` todavía no expone rutas, por eso las
 * llamadas HTTP quedan comentadas dentro de cada función. Para activarlas:
 *   1. Descomentar el import de `http` y las líneas marcadas «INTEGRACIÓN REAL».
 *   2. Eliminar el bloque mock de la función correspondiente.
 *   3. Verificar que el backend responda con el contrato de arriba.
 * ─────────────────────────────────────────────────────────────────────────
 */

/* ── INTEGRACIÓN REAL: descomentar cuando existan los endpoints ──────────
import { http } from "../../../services/http";
──────────────────────────────────────────────────────────────────────── */

import { MATERIALES_MOCK, PRODUCTOS_MOCK } from "./mockData";
import { hexDeColor } from "../utils/catalogos";

/** Error de negocio del inventario (stock insuficiente, ítem inexistente…). */
export class ErrorInventario extends Error {
  constructor(mensaje, codigo = "ERROR_INVENTARIO") {
    super(mensaje);
    this.name = "ErrorInventario";
    this.codigo = codigo;
  }
}

/* ── Almacén temporal en memoria (se retira al conectar la API) ────────── */
let productos = PRODUCTOS_MOCK.map((item) => ({ ...item }));
let materiales = MATERIALES_MOCK.map((item) => ({ ...item }));

/* IDs nuevos por encima de cualquier id del mock, sin colisiones. */
let secuenciaId = Date.now();
const siguienteId = () => (secuenciaId += 1);

const copiar = (item) => ({ ...item });

/**
 * Normaliza un ítem recibido del backend o del mock.
 * DRF entrega los DecimalField como string; la UI trabaja con números.
 * @param {object} item
 * @returns {object}
 */
export function normalizarItem(item) {
  return {
    ...item,
    cantidad: Number(item.cantidad) || 0,
    stock_minimo: Number(item.stock_minimo) || 0,
    precio:
      typeof item.precio === "string"
        ? item.precio
        : Number(item.precio ?? 0).toFixed(2),
  };
}

/** Busca un ítem en el almacén mock y devuelve su lista e índice. */
function localizar(id) {
  let indice = materiales.findIndex(
    (item) => Number(item.id) === Number(id)
  );
  if (indice >= 0) return { lista: materiales, indice };

  indice = productos.findIndex((item) => Number(item.id) === Number(id));
  if (indice >= 0) return { lista: productos, indice };

  return null;
}

/**
 * Copia inicial del almacén mock para hidratar el hook sin parpadeo.
 * Solo se usa mientras no exista la API; luego se reemplaza por `listarItems()`.
 * @returns {{ productos: object[], materiales: object[] }}
 */
export function obtenerItemsIniciales() {
  return {
    productos: productos.map((item) => normalizarItem(copiar(item))),
    materiales: materiales.map((item) => normalizarItem(copiar(item))),
  };
}

/**
 * Lista los ítems del inventario, opcionalmente filtrados por tipo.
 * @param {{ tipo?: "PRODUCTO" | "MATERIAL" }} [opciones]
 * @returns {Promise<object[]>}
 */
export async function listarItems({ tipo } = {}) {
  /* INTEGRACIÓN REAL:
  const { data } = await http.get("/inventory/items/", {
    params: tipo ? { tipo } : undefined,
  });
  const items = Array.isArray(data) ? data : data.results;
  return items.map(normalizarItem);
  */

  const todos = [...productos, ...materiales];
  const filtrados = tipo ? todos.filter((item) => item.tipo === tipo) : todos;
  return filtrados.map((item) => normalizarItem(copiar(item)));
}

/**
 * Crea un producto terminado o una materia prima.
 * @param {object} datos — campos del formulario (sin `id` ni `activo`).
 * @returns {Promise<object>} ítem creado
 */
export async function crearItem(datos) {
  /* INTEGRACIÓN REAL:
  const { data } = await http.post("/inventory/items/", datos);
  return normalizarItem(data);
  */

  const nuevo = normalizarItem({
    ...datos,
    tipo: datos.tipo === "MATERIAL" ? "MATERIAL" : "PRODUCTO",
    id: siguienteId(),
    activo: true,
    color_hex: datos.color_hex ?? hexDeColor(datos.color),
  });

  if (nuevo.tipo === "MATERIAL") {
    materiales = [...materiales, nuevo];
  } else {
    productos = [...productos, nuevo];
  }

  return copiar(nuevo);
}

/**
 * Actualiza un ítem existente conservando su id y su tipo.
 * @param {number} id
 * @param {object} datos — campos del formulario.
 * @returns {Promise<object>} ítem actualizado
 */
export async function actualizarItem(id, datos) {
  /* INTEGRACIÓN REAL:
  const { data } = await http.patch(`/inventory/items/${id}/`, datos);
  return normalizarItem(data);
  */

  const ubicacion = localizar(id);
  if (!ubicacion) {
    throw new ErrorInventario(
      "No se encontró el ítem que deseas editar.",
      "NO_ENCONTRADO"
    );
  }

  const existente = ubicacion.lista[ubicacion.indice];
  const actualizado = normalizarItem({
    ...existente,
    ...datos,
    id: existente.id,
    tipo: existente.tipo,
    color_hex: datos.color_hex ?? hexDeColor(datos.color ?? existente.color),
  });

  ubicacion.lista[ubicacion.indice] = actualizado;
  return copiar(actualizado);
}

/**
 * Elimina un ítem del inventario (en la API será un borrado lógico).
 * @param {number} id
 * @returns {Promise<object>} ítem eliminado
 */
export async function eliminarItem(id) {
  /* INTEGRACIÓN REAL:
  await http.delete(`/inventory/items/${id}/`);
  return { id };
  */

  const ubicacion = localizar(id);
  if (!ubicacion) {
    throw new ErrorInventario(
      "No se encontró el ítem que deseas eliminar.",
      "NO_ENCONTRADO"
    );
  }

  const [eliminado] = ubicacion.lista.splice(ubicacion.indice, 1);
  return copiar(eliminado);
}

/**
 * Registra una entrada (+) o una salida (−) de existencias.
 * @param {number} id
 * @param {number} delta — positivo = entrada, negativo = salida
 * @param {string} motivo — motivo del movimiento
 * @returns {Promise<object>} ítem con el stock actualizado
 */
export async function ajustarStock(id, delta, motivo = "Ajuste manual") {
  /* INTEGRACIÓN REAL:
  const { data } = await http.post(`/inventory/items/${id}/ajustar-stock/`, {
    cantidad: delta,
    motivo,
  });
  return normalizarItem(data);
  */

  const ubicacion = localizar(id);
  if (!ubicacion) {
    throw new ErrorInventario(
      "No se encontró el ítem seleccionado.",
      "NO_ENCONTRADO"
    );
  }

  const existente = ubicacion.lista[ubicacion.indice];
  /* Se redondea a 4 decimales, igual que inventory.Stock (decimal_places=4). */
  const nuevoStock =
    Math.round((Number(existente.cantidad) + Number(delta)) * 10000) / 10000;

  if (!Number.isFinite(nuevoStock) || nuevoStock < 0) {
    throw new ErrorInventario(
      `No hay stock suficiente de "${existente.descripcion}" para registrar la salida.`,
      "STOCK_INSUFICIENTE"
    );
  }

  const actualizado = { ...existente, cantidad: nuevoStock };
  ubicacion.lista[ubicacion.indice] = actualizado;

  /* En la API real el backend registrará el MovimientoStock con este motivo. */
  void motivo;

  return copiar(actualizado);
}
