/**
 * catalogoService.js — Capa de datos del Catálogo (solo lectura).
 *
 * IMPORTANTE: `/api/v1/catalog/` es 100% de lectura. Este módulo únicamente
 * ejecuta `GET`; cualquier `POST`, `PUT`, `PATCH` o `DELETE` devolvería `405`
 * y está prohibido por el contrato (contexto.md, sección 3.1).
 *
 * Endpoints (prefijo `/api/v1`):
 *   GET /catalog/categorias/
 *   GET /catalog/subcategorias/
 *   GET /catalog/unidades-medida/
 *   GET /catalog/tallas/
 *   GET /catalog/materiales/
 *   GET /catalog/productos/
 *   GET /catalog/variantes/
 *   GET /catalog/servicios/
 *
 * Todos los listados están paginados de 20 en 20
 * (`{ count, next, previous, results }`). Los wrappers devuelven el objeto
 * normalizado de `utils/paginacion.js`.
 *
 * Notas del modelo:
 *   - `Producto` no tiene `precio`, `valor_stock` ni `unidad_medida`; el stock
 *     vive por variante (`VarianteProducto`: sku, talla, color, codigo_barras).
 *   - `Material` no tiene `color`.
 *   - Los `DecimalField` (p. ej. `stock_minimo_global`) llegan como string.
 */

import { http } from "../../../services/http";
import { peticion } from "../../../services/errores";
import { limpiarParametros } from "../../../utils/consulta";
import { normalizarPagina, parametrosPagina } from "../../../utils/paginacion";

export const RUTAS_CATALOGO = Object.freeze({
  categorias: "/catalog/categorias/",
  subcategorias: "/catalog/subcategorias/",
  unidadesMedida: "/catalog/unidades-medida/",
  tallas: "/catalog/tallas/",
  materiales: "/catalog/materiales/",
  productos: "/catalog/productos/",
  variantes: "/catalog/variantes/",
  servicios: "/catalog/servicios/",
});

/**
 * Lista un recurso del catálogo.
 * @param {string} ruta
 * @param {object} [filtros] — parámetros de DRF (`page`, `search`, `ordering`,
 *   `categoria`, `producto`, `tipo`, `activo`…).
 * @param {string} mensaje
 */
async function listar(ruta, filtros = {}, mensaje) {
  const { page = 1, ...resto } = filtros;
  const params = limpiarParametros({ ...resto, ...parametrosPagina(page) });

  const { data } = await peticion(
    http.get(ruta, { params }),
    mensaje || "No se pudo cargar el catálogo."
  );

  return normalizarPagina(data, page);
}

/** Categorías (filtrables por `tipo`: MATERIAL | PRODUCTO | SERVICIO). */
export function listarCategorias(filtros) {
  return listar(RUTAS_CATALOGO.categorias, filtros, "No se pudieron cargar las categorías.");
}

/** Subcategorías (filtrables por `categoria`). */
export function listarSubcategorias(filtros) {
  return listar(
    RUTAS_CATALOGO.subcategorias,
    filtros,
    "No se pudieron cargar las subcategorías."
  );
}

/** Unidades de medida (`codigo`, `nombre`, `permite_decimales`). */
export function listarUnidadesMedida(filtros) {
  return listar(
    RUTAS_CATALOGO.unidadesMedida,
    filtros,
    "No se pudieron cargar las unidades de medida."
  );
}

/** Tallas (`codigo`, `nombre`, `orden`). */
export function listarTallas(filtros) {
  return listar(RUTAS_CATALOGO.tallas, filtros, "No se pudieron cargar las tallas.");
}

/**
 * Materias primas: `codigo`, `nombre`, `categoria`, `unidad_medida`,
 * `es_continuo`, `stock_minimo_global` (string decimal), sin `color`.
 */
export function listarMateriales(filtros) {
  return listar(RUTAS_CATALOGO.materiales, filtros, "No se pudieron cargar los materiales.");
}

/**
 * Productos: `codigo`, `nombre`, `descripcion`, `subcategoria`, `tipo`
 * (TERMINADO | SEMITERMINADO | SERVICIO). Sin precio ni stock propio.
 */
export function listarProductos(filtros) {
  return listar(RUTAS_CATALOGO.productos, filtros, "No se pudieron cargar los productos.");
}

/**
 * Variantes stockeables: `producto`, `talla`, `color`, `sku`, `codigo_barras`.
 * El stock de un producto terminado se consulta por variante.
 */
export function listarVariantes(filtros) {
  return listar(RUTAS_CATALOGO.variantes, filtros, "No se pudieron cargar las variantes.");
}

/** Servicios del negocio (`nombre`, `descripcion`, `unidad_medida`). */
export function listarServicios(filtros) {
  return listar(RUTAS_CATALOGO.servicios, filtros, "No se pudieron cargar los servicios.");
}

/**
 * Carga en paralelo los catálogos base que usan los formularios y filtros.
 * Devuelve las primeras páginas ya normalizadas.
 *
 * @param {object} [opciones]
 * @param {boolean} [opciones.incluirServicios=false]
 * @returns {Promise<{
 *   categorias: object,
 *   subcategorias: object,
 *   unidadesMedida: object,
 *   tallas: object,
 *   servicios?: object
 * }>}
 */
export async function cargarCatalogosBase({ incluirServicios = false } = {}) {
  const [categorias, subcategorias, unidadesMedida, tallas, servicios] = await Promise.all([
    listarCategorias(),
    listarSubcategorias(),
    listarUnidadesMedida(),
    listarTallas(),
    incluirServicios ? listarServicios() : Promise.resolve(null),
  ]);

  return {
    categorias,
    subcategorias,
    unidadesMedida,
    tallas,
    ...(servicios ? { servicios } : {}),
  };
}
