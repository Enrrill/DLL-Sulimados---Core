/**
 * inventarioService.js — Capa de datos del Inventario (API real).
 *
 * Reemplaza el antiguo servicio basado en `/inventory/items/` y en el ajuste
 * manual de stock por producto. Esas rutas no existen en el contrato actual
 * y no deben volver a usarse.
 *
 * Endpoints (prefijo `/api/v1`):
 *
 *   LOTES
 *     GET   /inventory/lotes/                       → página (20)
 *     GET   /inventory/lotes/{id}/
 *     POST  /inventory/lotes/
 *     POST  /inventory/lotes/{id}/entrada/
 *     POST  /inventory/lotes/{id}/consumo/
 *     POST  /inventory/lotes/{id}/marcar-desperdicio/
 *     PATCH /inventory/lotes/{id}/estado/
 *     (NO se envía PUT/PATCH/DELETE genérico sobre /lotes/)
 *
 *   GUÍAS DE TRANSFERENCIA
 *     GET   /inventory/guias-transferencia/         → página (20)
 *     GET   /inventory/guias-transferencia/{id}/
 *     POST  /inventory/guias-transferencia/
 *     PUT   /inventory/guias-transferencia/{id}/    (solo BORRADOR)
 *     PATCH /inventory/guias-transferencia/{id}/    (solo BORRADOR)
 *     POST  /inventory/guias-transferencia/{id}/despachar/
 *     POST  /inventory/guias-transferencia/{id}/recibir/
 *     POST  /inventory/guias-transferencia/{id}/rechazar/
 *     (NO se envía DELETE)
 *
 *   MOVIMIENTOS
 *     GET   /inventory/movimientos/                  → página (20), solo lectura
 *
 *   NIVELES MÍNIMOS
 *     GET/POST      /inventory/niveles-minimos/
 *     PATCH/DELETE  /inventory/niveles-minimos/{id}/
 *
 *   EXCEPCIONES SIN PAGINACIÓN (devuelven lista simple)
 *     GET /inventory/alertas-stock/
 *     GET /inventory/stocks/consolidado/
 *
 *   VALORIZACIÓN
 *     GET /inventory/valorizacion/                   → página (20)
 *
 *   CATÁLOGO (SOLO LECTURA, usado por los selectores de inventario)
 *     GET /catalog/materiales/
 *     GET /catalog/productos/
 *     GET /catalog/variantes/
 *     GET /catalog/unidades-medida/
 *
 * Decimales: todos los campos `DecimalField` viajan como string
 * ("12.5000", "45.00"). Este módulo no los convierte a `Number`; para
 * totalizar se usa `utils/decimales.js` (BigInt escalado).
 */

import { http } from "../../../services/http";
import { ErrorApi, peticion } from "../../../services/errores";
import { limpiarParametros } from "../../../utils/consulta";
import {
  extraerResultados,
  normalizarPagina,
  parametrosPagina,
} from "../../../utils/paginacion";

export const RUTAS_INVENTARIO = Object.freeze({
  lotes: "/inventory/lotes/",
  lote: (id) => `/inventory/lotes/${id}/`,
  loteEntrada: (id) => `/inventory/lotes/${id}/entrada/`,
  loteConsumo: (id) => `/inventory/lotes/${id}/consumo/`,
  loteDesperdicio: (id) => `/inventory/lotes/${id}/marcar-desperdicio/`,
  loteEstado: (id) => `/inventory/lotes/${id}/estado/`,

  guias: "/inventory/guias-transferencia/",
  guia: (id) => `/inventory/guias-transferencia/${id}/`,
  guiaDespachar: (id) => `/inventory/guias-transferencia/${id}/despachar/`,
  guiaRecibir: (id) => `/inventory/guias-transferencia/${id}/recibir/`,
  guiaRechazar: (id) => `/inventory/guias-transferencia/${id}/rechazar/`,

  movimientos: "/inventory/movimientos/",
  nivelesMinimos: "/inventory/niveles-minimos/",
  nivelMinimo: (id) => `/inventory/niveles-minimos/${id}/`,
  alertasStock: "/inventory/alertas-stock/",
  stockConsolidado: "/inventory/stocks/consolidado/",
  valorizacion: "/inventory/valorizacion/",
});

/** Rutas de catálogo consumidas en modo lectura por los selectores. */
export const RUTAS_CATALOGO_INVENTARIO = Object.freeze({
  materiales: "/catalog/materiales/",
  productos: "/catalog/productos/",
  variantes: "/catalog/variantes/",
  unidadesMedida: "/catalog/unidades-medida/",
});

export const ESTADOS_LOTE = Object.freeze([
  "DISPONIBLE",
  "CONSIGNADO",
  "EN_TRANSITO",
  "RESERVADO",
  "DANADO",
  "VENCIDO",
]);

/** `DESPERDICIO` solo se alcanza por la acción irreversible `marcar-desperdicio`. */
export const ESTADO_LOTE_DESPERDICIO = "DESPERDICIO";

/** Orígenes admitidos al crear un lote o registrar una entrada. */
export const ORIGENES_LOTE = Object.freeze([
  "DIRECTA",
  "COMPRA",
  "TRANSFERENCIA",
  "DEVOLUCION",
]);

/** Estados que acepta el cambio de estado manual (nunca `DESPERDICIO`). */
export const ESTADOS_CAMBIO_LOTE = ESTADOS_LOTE;

export const ESTADOS_GUIA = Object.freeze([
  "BORRADOR",
  "EN_TRANSITO",
  "RECIBIDA",
  "RECHAZADA",
]);

export const ESTADOS_LINEA_GUIA = Object.freeze([
  "PENDIENTE",
  "DESPACHADA",
  "RECIBIDA",
  "DESVIADA",
]);

export const TIPOS_MOVIMIENTO = Object.freeze(["ENTRADA", "SALIDA", "TRANSFERENCIA"]);

export const FILTROS_VENCIMIENTO = Object.freeze(["vencido", "vigente", "sin_fecha"]);

/** Convierte un decimal de envío a string, sin pasar por coma flotante. */
function decimalEnvio(valor) {
  if (valor === undefined || valor === null || valor === "") return valor;
  return typeof valor === "string" ? valor.trim().replace(",", ".") : String(valor);
}

/** Aplica `decimalEnvio` a un payload copiado. */
function conDecimales(datos = {}, campos = []) {
  const salida = { ...datos };
  campos.forEach((campo) => {
    if (campo in salida) salida[campo] = decimalEnvio(salida[campo]);
  });
  return salida;
}

function validarDatos(condicion, mensaje) {
  if (condicion) return;
  throw new ErrorApi(mensaje, {
    status: 400,
    codigo: "VALIDACION",
    detalle: mensaje,
  });
}

/** Lista paginada genérica de inventario. */
async function listar(ruta, filtros = {}, mensaje) {
  const { page = 1, ...resto } = filtros;
  const params = limpiarParametros({ ...resto, ...parametrosPagina(page) });

  const { data } = await peticion(
    http.get(ruta, { params }),
    mensaje || "No se pudo cargar la información del inventario."
  );

  return normalizarPagina(data, page);
}

/** Lista simple (sin paginación), usada por alertas y consolidado. */
async function listarSimple(ruta, filtros = {}, mensaje) {
  const { data } = await peticion(
    http.get(ruta, { params: limpiarParametros(filtros) }),
    mensaje || "No se pudo cargar la información del inventario."
  );

  return extraerResultados(data);
}

/* ────────────────────────────── LOTES ────────────────────────────── */

/**
 * Lista lotes. Filtros admitidos por el backend:
 * `local`, `material`, `estado`, `vencimiento` (vencido | vigente | sin_fecha)
 * y `page`.
 */
export function listarLotes(filtros = {}) {
  return listar(RUTAS_INVENTARIO.lotes, filtros, "No se pudieron cargar los lotes.");
}

/** Detalle de un lote. */
export async function obtenerLote(id) {
  const { data } = await peticion(
    http.get(RUTAS_INVENTARIO.lote(id)),
    "No se pudo cargar el lote."
  );
  return data;
}

/**
 * Crea un lote.
 * Campos decimales esperados como string: `longitud_inicial`,
 * `longitud_actual`, `costo_unitario`.
 */
export async function crearLote(datos) {
  const cuerpo = conDecimales(datos, [
    "cantidad",
    "longitud_inicial",
    "longitud_actual",
    "costo_unitario",
  ]);

  const { data } = await peticion(
    http.post(RUTAS_INVENTARIO.lotes, cuerpo),
    "No se pudo crear el lote."
  );
  return data;
}

/** Registra una entrada de existencias en un lote. */
export async function registrarEntradaLote(id, datos = {}) {
  const cuerpo = conDecimales(datos, ["cantidad", "longitud", "costo_unitario"]);

  const { data } = await peticion(
    http.post(RUTAS_INVENTARIO.loteEntrada(id), cuerpo),
    "No se pudo registrar la entrada del lote."
  );
  return data;
}

/** Registra el consumo de un lote (el backend bloquea VENCIDO/DESPERDICIO). */
export async function registrarConsumoLote(id, datos = {}) {
  const cuerpo = conDecimales(datos, ["cantidad"]);

  const { data } = await peticion(
    http.post(RUTAS_INVENTARIO.loteConsumo(id), cuerpo),
    "No se pudo registrar el consumo del lote."
  );
  return data;
}

/**
 * Marca un lote como DESPERDICIO (irreversible, descuenta stock).
 * `motivo` es obligatorio; `cantidad` es obligatoria para materiales no
 * continuos y se envía como string.
 *
 * Solo `admin` / `gerente`; la UI debe confirmar explícitamente antes.
 */
export async function marcarDesperdicioLote(id, { motivo, cantidad } = {}) {
  const motivoLimpio = String(motivo ?? "").trim();
  validarDatos(motivoLimpio.length > 0, "El motivo del desperdicio es obligatorio.");

  const cuerpo = { motivo: motivoLimpio };
  if (cantidad !== undefined && cantidad !== null && cantidad !== "") {
    cuerpo.cantidad = decimalEnvio(cantidad);
  }

  const { data } = await peticion(
    http.post(RUTAS_INVENTARIO.loteDesperdicio(id), cuerpo),
    "No se pudo marcar el lote como desperdicio."
  );
  return data;
}

/**
 * Cambia el estado de un lote (solo `admin` / `gerente`).
 * Nunca se envía DESPERDICIO: para eso existe `marcarDesperdicioLote`.
 */
export async function cambiarEstadoLote(id, estado) {
  validarDatos(
    ESTADOS_LOTE.includes(estado),
    `Estado de lote no permitido: ${estado}.`
  );

  const { data } = await peticion(
    http.patch(RUTAS_INVENTARIO.loteEstado(id), { estado }),
    "No se pudo cambiar el estado del lote."
  );
  return data;
}

/* ────────────────────── GUÍAS DE TRANSFERENCIA ────────────────────── */

/**
 * Lista guías. Filtros: `estado`, `local_origen`, `local_destino`, `local`,
 * `fecha_desde`, `fecha_hasta` (ISO `YYYY-MM-DD`), `ordering` y `page`.
 */
export function listarGuiasTransferencia(filtros = {}) {
  return listar(
    RUTAS_INVENTARIO.guias,
    filtros,
    "No se pudieron cargar las guías de transferencia."
  );
}

/** Detalle de una guía (incluye `lineas` activas). */
export async function obtenerGuiaTransferencia(id) {
  const { data } = await peticion(
    http.get(RUTAS_INVENTARIO.guia(id)),
    "No se pudo cargar la guía de transferencia."
  );
  return data;
}

/** Valida las reglas de negocio de una guía antes de enviarla. */
export function validarGuia(datos = {}) {
  const { local_origen, local_destino, lineas } = datos;

  if (local_origen != null && local_destino != null) {
    validarDatos(
      String(local_origen) !== String(local_destino),
      "El local de origen y el de destino deben ser distintos."
    );
  }

  if (Array.isArray(lineas)) {
    lineas.forEach((linea, indice) => {
      const tieneLote = linea?.lote != null;
      const tieneVariante = linea?.variante != null;

      validarDatos(
        tieneLote !== tieneVariante,
        `La línea ${indice + 1} debe tener exactamente un lote o una variante.`
      );
      validarDatos(
        Number(linea?.cantidad) > 0,
        `La cantidad de la línea ${indice + 1} debe ser mayor que 0.`
      );
      validarDatos(
        linea?.unidad_medida != null && linea.unidad_medida !== "",
        `La unidad de medida de la línea ${indice + 1} es obligatoria.`
      );
    });
  }

  return datos;
}

/** Normaliza las cantidades de las líneas a string decimal. */
function normalizarLineasGuia(lineas) {
  if (!Array.isArray(lineas)) return lineas;

  return lineas.map((linea) => ({
    ...linea,
    cantidad: decimalEnvio(linea?.cantidad),
  }));
}

/**
 * Crea una guía en BORRADOR.
 * Cada línea debe traer exactamente `lote` o `variante`, `cantidad` > 0 y
 * `unidad_medida`. `local_origen` y `local_destino` deben ser distintos.
 */
export async function crearGuiaTransferencia(datos) {
  const cuerpo = validarGuia({
    ...datos,
    lineas: normalizarLineasGuia(datos?.lineas),
  });

  const { data } = await peticion(
    http.post(RUTAS_INVENTARIO.guias, cuerpo),
    "No se pudo crear la guía de transferencia."
  );
  return data;
}

/**
 * Edita una guía en BORRADOR.
 * Las líneas omitidas se desactivan en el backend; las conservadas deben
 * enviar su `id`. Origen, destino y código son inmutables.
 *
 * @param {number} id
 * @param {object} datos
 * @param {{ parcial?: boolean }} [opciones]
 */
export async function actualizarGuiaTransferencia(id, datos, { parcial = false } = {}) {
  const cuerpo = validarGuia({
    ...datos,
    lineas: normalizarLineasGuia(datos?.lineas),
  });

  const solicitud = parcial
    ? http.patch(RUTAS_INVENTARIO.guia(id), cuerpo)
    : http.put(RUTAS_INVENTARIO.guia(id), cuerpo);

  const { data } = await peticion(
    solicitud,
    "No se pudo actualizar la guía de transferencia."
  );
  return data;
}

/** Despacha una guía en BORRADOR (sin body; descuenta stock en origen). */
export async function despacharGuiaTransferencia(id) {
  const { data } = await peticion(
    http.post(RUTAS_INVENTARIO.guiaDespachar(id)),
    "No se pudo despachar la guía de transferencia."
  );
  return data;
}

/**
 * Recibe una guía EN_TRANSITO.
 * Recepción completa: sin body. Parcial:
 *   { cantidades: { "<linea_id>": "12.0000" } }
 * El backend marca la línea como DESVIADA si se recibe menos de lo enviado.
 */
export async function recibirGuiaTransferencia(id, { cantidades } = {}) {
  const cuerpo = {};

  if (cantidades && typeof cantidades === "object" && Object.keys(cantidades).length > 0) {
    cuerpo.cantidades = Object.fromEntries(
      Object.entries(cantidades).map(([lineaId, valor]) => [
        lineaId,
        decimalEnvio(valor),
      ])
    );
  }

  const { data } = await peticion(
    http.post(RUTAS_INVENTARIO.guiaRecibir(id), cuerpo),
    "No se pudo recibir la guía de transferencia."
  );
  return data;
}

/** Rechaza una guía en BORRADOR o EN_TRANSITO; `motivo` es obligatorio. */
export async function rechazarGuiaTransferencia(id, { motivo } = {}) {
  const motivoLimpio = String(motivo ?? "").trim();
  validarDatos(motivoLimpio.length > 0, "El motivo del rechazo es obligatorio.");

  const { data } = await peticion(
    http.post(RUTAS_INVENTARIO.guiaRechazar(id), { motivo: motivoLimpio }),
    "No se pudo rechazar la guía de transferencia."
  );
  return data;
}

/* ──────────────────────────── MOVIMIENTOS ──────────────────────────── */

/**
 * Historial de movimientos (solo lectura).
 * Filtros admitidos por el backend: `local`, `tipo`
 * (ENTRADA | SALIDA | TRANSFERENCIA), `ordering` (`creado_en` /
 * `-creado_en`) y `page`.
 *
 * Puede devolver `tipo_item` o el ítem como `null` en registros históricos;
 * la UI muestra "Sin ítem (histórico)".
 */
export function listarMovimientos(filtros = {}) {
  return listar(
    RUTAS_INVENTARIO.movimientos,
    { ...filtros, ordering: filtros.ordering ?? "-creado_en" },
    "No se pudieron cargar los movimientos de stock."
  );
}

/* ─────────────────────────── NIVELES MÍNIMOS ───────────────────────── */

/**
 * Lista niveles mínimos. Filtros: `local`, `material`, `producto` y `page`.
 */
export function listarNivelesMinimos(filtros = {}) {
  return listar(
    RUTAS_INVENTARIO.nivelesMinimos,
    filtros,
    "No se pudieron cargar los niveles mínimos."
  );
}

/** Valida que un nivel mínimo tenga exactamente material o producto. */
function validarNivelMinimo(datos) {
  const tieneMaterial = datos?.material != null;
  const tieneProducto = datos?.producto != null;

  validarDatos(
    tieneMaterial !== tieneProducto,
    "Debes indicar exactamente un material o un producto."
  );
  validarDatos(
    datos?.cantidad_minima_alerta !== undefined &&
      datos.cantidad_minima_alerta !== null &&
      datos.cantidad_minima_alerta !== "" &&
      Number(datos.cantidad_minima_alerta) >= 0,
    "La cantidad mínima de alerta debe ser mayor o igual a 0."
  );

  return datos;
}

/** Crea un nivel mínimo (solo admin / gerente). */
export async function crearNivelMinimo(datos) {
  const cuerpo = validarNivelMinimo({
    ...datos,
    cantidad_minima_alerta: decimalEnvio(datos?.cantidad_minima_alerta),
  });

  const { data } = await peticion(
    http.post(RUTAS_INVENTARIO.nivelesMinimos, cuerpo),
    "No se pudo crear el nivel mínimo."
  );
  return data;
}

/**
 * Actualiza un nivel mínimo. Para la edición normal solo cambia
 * `cantidad_minima_alerta`; material/producto/local no deberían modificarse.
 */
export async function actualizarNivelMinimo(id, datos) {
  const cuerpo = conDecimales(datos, ["cantidad_minima_alerta"]);
  validarDatos(
    cuerpo.cantidad_minima_alerta === undefined ||
      (cuerpo.cantidad_minima_alerta !== "" &&
        Number(cuerpo.cantidad_minima_alerta) >= 0),
    "La cantidad mínima de alerta debe ser mayor o igual a 0."
  );

  const { data } = await peticion(
    http.patch(RUTAS_INVENTARIO.nivelMinimo(id), cuerpo),
    "No se pudo actualizar el nivel mínimo."
  );
  return data;
}

/** Baja lógica de un nivel mínimo (solo admin / gerente). */
export async function eliminarNivelMinimo(id) {
  await peticion(
    http.delete(RUTAS_INVENTARIO.nivelMinimo(id)),
    "No se pudo eliminar el nivel mínimo."
  );
  return { id };
}

/* ─────────────────── ALERTAS Y CONSOLIDADO (SIN PAGINAR) ───────────── */

/**
 * Alertas de stock. Devuelve una lista simple (sin `count`/`next`/`results`).
 * Único filtro del backend: `local`. La severidad se deriva en el frontend.
 *
 * Cada alerta trae `alcance` (LOCAL/GLOBAL), `local` (código o null en
 * GLOBAL), `tipo_item` (MATERIAL/PRODUCTO), `item_id`, `item`,
 * `cantidad_disponible` y `cantidad_minima` (decimales string).
 */
export function listarAlertasStock(filtros = {}) {
  return listarSimple(
    RUTAS_INVENTARIO.alertasStock,
    { ...filtros },
    "No se pudieron cargar las alertas de stock."
  );
}

/**
 * Stock consolidado. Devuelve una lista simple (sin paginación) y el
 * endpoint no admite filtros de consulta.
 *
 * Cada fila: `tipo`, `item_codigo`, `item_nombre`, `cantidad_total`,
 * `cantidad_reservada_total` (decimales string). Si el backend desglosa por
 * sucursal, la fila puede incluir además `local`, `cantidad_disponible` y
 * `cantidad_reservada`.
 *
 * Solo `admin` / `gerente`.
 */
export function listarStocksConsolidado(filtros = {}) {
  return listarSimple(
    RUTAS_INVENTARIO.stockConsolidado,
    { ...filtros },
    "No se pudo cargar el stock consolidado."
  );
}

/* ─────────────────────────── VALORIZACIÓN ─────────────────────────── */

/**
 * Valorización del inventario (paginada).
 * Filtros del backend: `local`, `material` y `page`. Los montos siempre se
 * expresan en USD; no existe filtro por moneda.
 *
 * Cada fila: `local`, `material_id`, `material`, `cantidad_disponible`,
 * `costo_promedio`, `valor_total` (strings) y `moneda` (`"USD"`).
 *
 * El total NO se calcula en el frontend: se expone `total`, que solo trae
 * valor si el backend lo incluye en la respuesta (`data.total`) y es `null`
 * en caso contrario.
 *
 * Solo `admin` / `gerente`.
 */
export async function listarValorizacion(filtros = {}) {
  const { page = 1, ...resto } = filtros;
  const params = limpiarParametros({ ...resto, ...parametrosPagina(page) });

  const { data } = await peticion(
    http.get(RUTAS_INVENTARIO.valorizacion, { params }),
    "No se pudo cargar la valorización del inventario."
  );

  const pagina = normalizarPagina(data, page);
  const total = data && !Array.isArray(data) ? data.total : undefined;

  return {
    ...pagina,
    total: total === undefined || total === null || total === "" ? null : String(total),
  };
}

/* ───────────────────── CATÁLOGO (SOLO LECTURA) ─────────────────────── */

/**
 * Materiales del catálogo: `codigo`, `nombre`, `categoria`, `unidad_medida`,
 * `es_continuo`, `stock_minimo_global` (string decimal), sin `color`.
 */
export function listarMateriales(filtros = {}) {
  return listar(
    RUTAS_CATALOGO_INVENTARIO.materiales,
    filtros,
    "No se pudieron cargar los materiales."
  );
}

/**
 * Productos: `codigo`, `nombre`, `descripcion`, `subcategoria`, `tipo`
 * (TERMINADO | SEMITERMINADO | SERVICIO). Sin precio ni stock propio.
 */
export function listarProductos(filtros = {}) {
  return listar(
    RUTAS_CATALOGO_INVENTARIO.productos,
    filtros,
    "No se pudieron cargar los productos."
  );
}

/**
 * Variantes stockeables: `producto`, `talla`, `color`, `sku`, `codigo_barras`.
 * El stock de un producto terminado se consulta por variante.
 */
export function listarVariantes(filtros = {}) {
  return listar(
    RUTAS_CATALOGO_INVENTARIO.variantes,
    filtros,
    "No se pudieron cargar las variantes."
  );
}

/** Unidades de medida (`codigo`, `nombre`, `permite_decimales`). */
export function listarUnidadesMedida(filtros = {}) {
  return listar(
    RUTAS_CATALOGO_INVENTARIO.unidadesMedida,
    filtros,
    "No se pudieron cargar las unidades de medida."
  );
}
