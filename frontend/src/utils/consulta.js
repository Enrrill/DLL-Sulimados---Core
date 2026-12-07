/**
 * consulta.js — Utilidades para construir querystrings de la API.
 *
 * Los filtros de las pantallas llegan como `""`, `null` o `undefined` cuando
 * no están activos. Enviarlos a DRF puede producir `400` (por ejemplo,
 * `estado=""`), así que se descartan antes de la petición.
 */

/**
 * Quita valores vacíos de un objeto de parámetros.
 * Conserva `0` y `false`, que sí son valores de filtro válidos.
 * @param {Record<string, unknown>} parametros
 * @returns {Record<string, unknown>}
 */
export function limpiarParametros(parametros = {}) {
  const salida = {};

  for (const [clave, valor] of Object.entries(parametros)) {
    if (valor === undefined || valor === null || valor === "") continue;
    if (Array.isArray(valor) && valor.length === 0) continue;
    salida[clave] = valor;
  }

  return salida;
}
