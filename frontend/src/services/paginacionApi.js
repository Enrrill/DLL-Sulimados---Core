import { extraerResultados } from "../utils/paginacion";

/**
 * Recorre todas las páginas de un listado DRF usando los enlaces `next`.
 * @param {(pagina: number) => Promise<unknown>} obtenerPagina
 * @param {{ maxPaginas?: number }} [opciones]
 */
export async function cargarPaginasCompletas(obtenerPagina, { maxPaginas = 50 } = {}) {
  const resultados = [];
  let pagina = 1;

  while (pagina <= maxPaginas) {
    const data = await obtenerPagina(pagina);
    resultados.push(...extraerResultados(data));

    if (!data?.next) break;
    pagina += 1;
  }

  return resultados;
}
