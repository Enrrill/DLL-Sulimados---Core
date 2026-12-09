/**
 * errores.js — Manejo estandarizado de errores HTTP del backend.
 *
 * Reglas de UI acordadas (contexto.md, sección 3.4):
 *   - 400: mostrar `detail` (o el primer error de campo) tal cual, sin reintentar.
 *   - 403: "No tiene permisos para esta operación" y ocultar la acción.
 *   - 404: limpiar el filtro inválido si aplica y recargar.
 *   - 405: "Operación no permitida." (endpoint inexistente o método no admitido).
 *
 * El backend DRF puede responder con distintas formas:
 *   { "detail": "..." }
 *   { "campo": ["mensaje"] }
 *   { "non_field_errors": ["mensaje"] }
 *   [ ... ]
 *   "<html>...</html>" (página de error del proxy)
 *
 * `normalizarErrorApi` convierte cualquiera de esas formas (y los errores de
 * red de Axios) en una `ErrorApi` lista para mostrar en un aviso o formulario.
 */

const MENSAJE_POR_DEFECTO = "No se pudo completar la operación.";

const MENSAJES_POR_ESTADO = {
  400: "Los datos enviados no son válidos.",
  401: "La sesión expiró. Vuelve a iniciar sesión.",
  403: "No tiene permisos para esta operación",
  404: "El recurso solicitado no existe.",
  405: "Operación no permitida.",
  500: "Ocurrió un error en el servidor.",
};

/** Acción recomendada para la UI según el estado HTTP. */
export const ACCIONES_ERROR = {
  MOSTRAR: "mostrar",
  OCULTAR_ACCION: "ocultar-accion",
  LIMPIAR_FILTRO: "limpiar-filtro",
  DESHABILITAR: "deshabilitar",
};

const ACCION_POR_ESTADO = {
  400: ACCIONES_ERROR.MOSTRAR,
  403: ACCIONES_ERROR.OCULTAR_ACCION,
  404: ACCIONES_ERROR.LIMPIAR_FILTRO,
  405: ACCIONES_ERROR.DESHABILITAR,
};

/** Error de API con estado y datos originales de la respuesta. */
export class ErrorApi extends Error {
  /**
   * @param {string} mensaje — mensaje listo para mostrar.
   * @param {object} [opciones]
   * @param {number|null} [opciones.status] — código HTTP (null si no hubo respuesta).
   * @param {string} [opciones.codigo] — código interno (`HTTP_403`, `SIN_CONEXION`…).
   * @param {string|null} [opciones.detalle] — `detail` original del backend.
   * @param {unknown} [opciones.datos] — cuerpo completo de la respuesta.
   * @param {unknown} [opciones.causa] — error original (Axios).
   */
  constructor(mensaje, opciones = {}) {
    super(mensaje || MENSAJE_POR_DEFECTO);
    this.name = "ErrorApi";
    this.status = opciones.status ?? null;
    this.codigo = opciones.codigo ?? (this.status ? `HTTP_${this.status}` : "ERROR_API");
    this.detalle = opciones.detalle ?? null;
    this.datos = opciones.datos ?? null;
    this.causa = opciones.causa ?? null;
  }

  get esValidacion() {
    return this.status === 400;
  }

  get esPermiso() {
    return this.status === 403;
  }

  get esNoEncontrado() {
    return this.status === 404;
  }

  get esNoPermitido() {
    return this.status === 405;
  }

  get esSinConexion() {
    return this.status === null;
  }
}

/** Indica si un valor parece una página HTML de error. */
const esHtml = (valor) =>
  typeof valor === "string" && valor.trimStart().startsWith("<");

/**
 * Extrae el primer mensaje legible de una respuesta DRF.
 * @param {unknown} datos
 * @returns {string}
 */
export function extraerMensaje(datos) {
  if (datos == null) return "";
  if (typeof datos === "string") return esHtml(datos) ? "" : datos.trim();
  if (typeof datos === "number" || typeof datos === "boolean") return String(datos);
  if (Array.isArray(datos)) {
    for (const elemento of datos) {
      const mensaje = extraerMensaje(elemento);
      if (mensaje) return mensaje;
    }
    return "";
  }
  if (typeof datos !== "object") return "";

  for (const clave of ["detail", "mensaje", "message", "error", "non_field_errors"]) {
    if (clave in datos) {
      const mensaje = extraerMensaje(datos[clave]);
      if (mensaje) return mensaje;
    }
  }

  for (const [campo, valor] of Object.entries(datos)) {
    const mensaje = extraerMensaje(valor);
    if (mensaje) return `${campo}: ${mensaje}`;
  }

  return "";
}

/** Convierte los errores de campo de DRF en `{ campo: "mensaje" }`. */
export function erroresPorCampo(datos) {
  if (!datos || typeof datos !== "object" || Array.isArray(datos)) return {};

  const errores = {};
  for (const [campo, valor] of Object.entries(datos)) {
    if (campo === "detail" || campo === "non_field_errors") continue;
    const mensaje = extraerMensaje(valor);
    if (mensaje) errores[campo] = mensaje;
  }
  return errores;
}

/**
 * Normaliza cualquier error de Axios/DRF a `ErrorApi`.
 * @param {unknown} error
 * @param {string} [mensajePorDefecto]
 * @returns {ErrorApi}
 */
export function normalizarErrorApi(error, mensajePorDefecto = MENSAJE_POR_DEFECTO) {
  if (error instanceof ErrorApi) return error;

  const respuesta = error?.response;
  const status = respuesta?.status ?? null;

  if (!respuesta) {
    return new ErrorApi("No se pudo conectar con el servidor.", {
      status: null,
      codigo: error?.code ?? "SIN_CONEXION",
      causa: error,
    });
  }

  const datos = respuesta.data;
  const detalle = extraerMensaje(datos);

  let mensaje;
  if (status === 400) {
    // En validación se muestra el mensaje del backend tal cual.
    mensaje = detalle || MENSAJES_POR_ESTADO[400];
  } else if (status === 403) {
    mensaje = MENSAJES_POR_ESTADO[403];
  } else if (status === 404) {
    mensaje = MENSAJES_POR_ESTADO[404];
  } else if (status === 405) {
    mensaje = MENSAJES_POR_ESTADO[405];
  } else {
    mensaje = detalle || MENSAJES_POR_ESTADO[status] || mensajePorDefecto;
  }

  return new ErrorApi(mensaje, {
    status,
    codigo: `HTTP_${status}`,
    detalle: detalle || null,
    datos,
    causa: error,
  });
}

/**
 * Ejecuta una promesa de Axios y normaliza sus errores.
 * @template T
 * @param {Promise<T>} promesa
 * @param {string} [mensajePorDefecto]
 * @returns {Promise<T>}
 */
export async function peticion(promesa, mensajePorDefecto = MENSAJE_POR_DEFECTO) {
  try {
    return await promesa;
  } catch (error) {
    throw normalizarErrorApi(error, mensajePorDefecto);
  }
}

/** Acción recomendada para un estado HTTP (ver `ACCIONES_ERROR`). */
export function accionRecomendada(status) {
  return ACCION_POR_ESTADO[status] ?? ACCIONES_ERROR.MOSTRAR;
}

/**
 * Punto único para reaccionar a un error HTTP en las pantallas.
 * No reintenta automáticamente: delega la decisión de UI en los callbacks.
 *
 * @param {unknown} error
 * @param {object} [opciones]
 * @param {string} [opciones.mensaje] — fallback si la respuesta no trae mensaje.
 * @param {(error: ErrorApi) => void} [opciones.al400] — mostrar `detail` y mantener el formulario.
 * @param {(error: ErrorApi) => void} [opciones.al403] — ocultar la acción / avisar permisos.
 * @param {(error: ErrorApi) => void} [opciones.al404] — limpiar filtro inválido y recargar.
 * @param {(error: ErrorApi) => void} [opciones.al405] — operación no permitida.
 * @param {(error: ErrorApi) => void} [opciones.alError] — resto de casos (red, 500…).
 * @returns {ErrorApi}
 */
export function manejarErrorHttp(error, opciones = {}) {
  const normalizado = normalizarErrorApi(error, opciones.mensaje);

  switch (normalizado.status) {
    case 400:
      opciones.al400?.(normalizado);
      break;
    case 403:
      opciones.al403?.(normalizado);
      break;
    case 404:
      opciones.al404?.(normalizado);
      break;
    case 405:
      opciones.al405?.(normalizado);
      break;
    default:
      opciones.alError?.(normalizado);
  }

  return normalizado;
}
