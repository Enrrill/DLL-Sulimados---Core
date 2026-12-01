/**
 * inventarioService.js — Servicio único de datos del módulo Inventario.
 *
 * Todas las operaciones de lectura y escritura del inventario pasan por aquí:
 * listar, crear, editar, eliminar y ajustar stock.
 *
 * Con `VITE_AUTH_MOCK=true` (ver `.env`) trabaja en memoria con los datos de
 * prueba de `mockData.js` (incluyendo `valor_stock` precalculado en el servicio).
 * En modo normal (`VITE_AUTH_MOCK !== "true"`), consume los endpoints REST
 * del backend mediante el cliente `http` (`services/http.js`).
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
 *     "valor_stock": "1260.00",                  // string decimal calculado por la API
 *     "activo": true                             // boolean (borrado lógico)
 *   }
 *
 * Notas de integración:
 * - `cantidad` y `stock_minimo` viajan como string desde DRF (DecimalField);
 *   `normalizarItem()` los convierte a number antes de entregarlos a la UI.
 * - `precio` y `valor_stock` se conservan como string decimal para no perder
 *   precisión; `normalizarItem()` acepta `valor_stock` o `valor_en_stock`
 *   calculados por el backend.
 * - `color_hex` no existe en la base de datos: se deriva de `color`.
 * - `id` se compara con Number() para tolerar respuestas donde llegue como texto.
 *
 * Mapeo con los modelos del backend (app `inventory` + `catalog`):
 *   tipo "MATERIAL" -> catalog.Material         + inventory.Stock
 *   tipo "PRODUCTO" -> catalog.VarianteProducto + inventory.Stock
 *   cantidad        -> inventory.Stock.cantidad_disponible
 *   stock_minimo    -> inventory.NivelMinimo.cantidad_minima_alerta
 *   ajuste          -> inventory.MovimientoStock (tipo ENTRADA / SALIDA)
 *
 * Endpoints REST (prefijo /api/v1, app `inventory`):
 *   GET    /inventory/items/?tipo=PRODUCTO|MATERIAL -> Item[] | { results: Item[], valor_total?: string }
 *   POST   /inventory/items/                        -> 201 Item
 *   PATCH  /inventory/items/{id}/                   -> 200 Item
 *   DELETE /inventory/items/{id}/                   -> 204 (borrado lógico)
 *   POST   /inventory/items/{id}/ajustar-stock/     -> 200 Item
 *          body: { "cantidad": -3, "motivo": "Venta" }  // cantidad con signo
 * ─────────────────────────────────────────────────────────────────────────
 */

import { http } from "../../../services/http";
import { MATERIALES_MOCK, PRODUCTOS_MOCK } from "./mockData";
import { hexDeColor } from "../utils/catalogos";

const USA_MOCK = import.meta.env.VITE_AUTH_MOCK === "true";

const RUTAS = {
  items: "/inventory/items/",
  item: (id) => `/inventory/items/${id}/`,
  ajustarStock: (id) => `/inventory/items/${id}/ajustar-stock/`,
};

/** Error de negocio del inventario (stock insuficiente, ítem inexistente…). */
export class ErrorInventario extends Error {
  constructor(mensaje, codigo = "ERROR_INVENTARIO") {
    super(mensaje);
    this.name = "ErrorInventario";
    this.codigo = codigo;
  }
}

/** Calcula el valor en stock exclusivamente para los registros mock del servicio. */
const calcularValorStockMock = (cantidad, precio) =>
  (Math.round((Number(cantidad) || 0) * (Number(precio) || 0) * 100) / 100).toFixed(2);

/** Enriquecimiento de objetos mock con `valor_stock` calculado desde el servicio. */
const conValorStockMock = (item) => ({
  ...item,
  valor_stock:
    item.valor_stock ?? calcularValorStockMock(item.cantidad, item.precio),
});

/* ── Almacén temporal en memoria (solo activo cuando VITE_AUTH_MOCK=true) ── */
let productos = USA_MOCK
  ? PRODUCTOS_MOCK.map((item) => conValorStockMock(item))
  : [];
let materiales = USA_MOCK
  ? MATERIALES_MOCK.map((item) => conValorStockMock(item))
  : [];

/* IDs nuevos por encima de cualquier id del mock, sin colisiones. */
let secuenciaId = Date.now();
const siguienteId = () => (secuenciaId += 1);

const copiar = (item) => ({ ...item });

/**
 * Normaliza un ítem recibido del backend o del mock.
 * DRF entrega los DecimalField como string; la UI trabaja con números en
 * cantidades y conserva `precio` y `valor_stock` con formato decimal.
 * @param {object} item
 * @returns {object}
 */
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

/** Extrae un mensaje legible desde un error HTTP de Axios/DRF. */
function aErrorInventario(error, mensajePorDefecto) {
  if (error instanceof ErrorInventario) return error;
  const data = error?.response?.data;
  const mensaje =
    (typeof data?.detail === "string" && data.detail) ||
    (typeof data?.mensaje === "string" && data.mensaje) ||
    (typeof data?.message === "string" && data.message) ||
    (!error?.response ? "No se pudo conectar con el servidor." : mensajePorDefecto);

  return new ErrorInventario(mensaje, String(error?.response?.status ?? "ERROR_API"));
}

/** Busca un ítem en el almacén mock y devuelve su lista e índice. */
function localizarMock(id) {
  let indice = materiales.findIndex(
    (item) => Number(item.id) === Number(id)
  );
  if (indice >= 0) return { lista: materiales, indice };

  indice = productos.findIndex((item) => Number(item.id) === Number(id));
  if (indice >= 0) return { lista: productos, indice };

  return null;
}

/** Indica si el servicio está operando en modo simulado (`VITE_AUTH_MOCK=true`). */
export const esModoMock = () => USA_MOCK;

/**
 * Copia inicial del almacén mock para hidratar el hook sin parpadeo cuando
 * `VITE_AUTH_MOCK=true`. En modo real devuelve listas vacías para que la carga
 * provenga exclusivamente de la API.
 * @returns {{ productos: object[], materiales: object[] }}
 */
export function obtenerItemsIniciales() {
  if (!USA_MOCK) {
    return { productos: [], materiales: [] };
  }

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
  if (USA_MOCK) {
    const todos = [...productos, ...materiales];
    const filtrados = tipo ? todos.filter((item) => item.tipo === tipo) : todos;
    return filtrados.map((item) => normalizarItem(copiar(item)));
  }

  try {
    const { data } = await http.get(RUTAS.items, {
      params: tipo ? { tipo } : undefined,
    });
    const items = Array.isArray(data) ? data : (data?.results ?? []);
    return items.map(normalizarItem);
  } catch (error) {
    throw aErrorInventario(error, "No se pudo cargar el inventario.");
  }
}

/**
 * Crea un producto terminado o una materia prima.
 * @param {object} datos — campos del formulario (sin `id` ni `activo`).
 * @returns {Promise<object>} ítem creado
 */
export async function crearItem(datos) {
  if (USA_MOCK) {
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

  try {
    const { data } = await http.post(RUTAS.items, datos);
    return normalizarItem(data);
  } catch (error) {
    throw aErrorInventario(error, "No se pudo agregar el ítem al inventario.");
  }
}

/**
 * Actualiza un ítem existente conservando su id y su tipo.
 * @param {number} id
 * @param {object} datos — campos del formulario.
 * @returns {Promise<object>} ítem actualizado
 */
export async function actualizarItem(id, datos) {
  if (USA_MOCK) {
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

  try {
    const { data } = await http.patch(RUTAS.item(id), datos);
    return normalizarItem(data);
  } catch (error) {
    throw aErrorInventario(error, "No se pudo actualizar el ítem.");
  }
}

/**
 * Elimina un ítem del inventario (en la API será un borrado lógico).
 * @param {number} id
 * @returns {Promise<object>} ítem eliminado o `{ id }`
 */
export async function eliminarItem(id) {
  if (USA_MOCK) {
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

  try {
    await http.delete(RUTAS.item(id));
    return { id };
  } catch (error) {
    throw aErrorInventario(error, "No se pudo eliminar el ítem.");
  }
}

/**
 * Registra una entrada (+) o una salida (−) de existencias.
 * @param {number} id
 * @param {number} delta — positivo = entrada, negativo = salida
 * @param {string} motivo — motivo del movimiento
 * @returns {Promise<object>} ítem con el stock actualizado
 */
export async function ajustarStock(id, delta, motivo) {
  if (USA_MOCK) {
    const ubicacion = localizarMock(id);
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

    const actualizado = normalizarItem({
      ...existente,
      cantidad: nuevoStock,
      valor_stock: calcularValorStockMock(nuevoStock, existente.precio),
    });
    ubicacion.lista[ubicacion.indice] = actualizado;

    /* En la API real el backend registrará el MovimientoStock con este motivo. */
    void motivo;

    return copiar(actualizado);
  }

  try {
    const { data } = await http.post(RUTAS.ajustarStock(id), {
      cantidad: delta,
      motivo,
    });
    return normalizarItem(data);
  } catch (error) {
    throw aErrorInventario(error, "No se pudo ajustar el stock.");
  }
}
