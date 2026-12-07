/**
 * paginacion.js — Contrato de paginación de la API (DRF).
 *
 * Por defecto todos los listados devuelven 20 elementos con la forma:
 *   { count, next, previous, results }
 *
 * Excepciones que devuelven una lista simple (sin paginar):
 *   - GET /inventory/alertas-stock/
 *   - GET /inventory/stocks/consolidado/
 *
 * Los servicios devuelven siempre `normalizarPagina(data)` para los listados
 * paginados y `extraerResultados(data)` para las excepciones. Así las
 * pantallas trabajan con un único objeto (`count`, `results`, `pagina`…)
 * sin repetir la lógica de detección.
 */

export const TAMANO_PAGINA = 20;
export const PARAMETRO_PAGINA = "page";
export const PARAMETRO_TAMANO = "page_size";

/** Parámetros de consulta para una página (1-based). */
export function parametrosPagina(pagina = 1) {
  return {
    [PARAMETRO_PAGINA]: Math.max(1, Number(pagina) || 1),
    [PARAMETRO_TAMANO]: TAMANO_PAGINA,
  };
}

/** True si `data` es una página de DRF: objeto con `count`, `results` y enlaces. */
export function esRespuestaPaginada(data) {
  return Boolean(
    data &&
      !Array.isArray(data) &&
      typeof data === "object" &&
      Array.isArray(data.results) &&
      typeof data.count === "number"
  );
}

/** Devuelve la lista de resultados tanto de una página como de una lista simple. */
export function extraerResultados(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

/** Lee el número de página de una URL `next`/`previous` de DRF. */
export function numeroPagina(url) {
  if (!url) return null;
  try {
    const parametros = new URL(url, "http://localhost").searchParams;
    const valor = parametros.get(PARAMETRO_PAGINA);
    return valor ? Number(valor) : null;
  } catch {
    return null;
  }
}

/**
 * Normaliza una respuesta paginada a un objeto estable para la UI.
 * Si la respuesta es una lista simple (excepciones), la envuelve como una
 * única página para que el componente de tabla no necesite dos ramas.
 *
 * @param {unknown} data — respuesta de Axios (`response.data`).
 * @param {number} [paginaSolicitada] — página pedida al backend.
 * @returns {{
 *   count: number,
 *   next: string|null,
 *   previous: string|null,
 *   results: object[],
 *   paginada: boolean,
 *   pagina: number,
 *   totalPaginas: number,
 *   tieneSiguiente: boolean,
 *   tieneAnterior: boolean
 * }}
 */
export function normalizarPagina(data, paginaSolicitada = 1) {
  const results = extraerResultados(data);
  const paginada = esRespuestaPaginada(data);
  const count = paginada ? data.count : results.length;
  const pagina = paginada ? Math.max(1, Number(paginaSolicitada) || 1) : 1;

  return {
    count,
    next: paginada ? (data.next ?? null) : null,
    previous: paginada ? (data.previous ?? null) : null,
    results,
    paginada,
    pagina,
    totalPaginas: Math.max(1, Math.ceil(count / TAMANO_PAGINA)),
    tieneSiguiente: paginada ? Boolean(data.next) : false,
    tieneAnterior: paginada ? Boolean(data.previous) : false,
  };
}

/** Página vacía, útil como estado inicial de una tabla. */
export function paginaVacia() {
  return normalizarPagina({ count: 0, next: null, previous: null, results: [] });
}
