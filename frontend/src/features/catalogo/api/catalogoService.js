/**
 * catalogoService.js — Capa de datos del Catálogo maestro.
 *
 * Endpoints (prefijo `/api/v1`):
 *
 *   GET /catalog/materiales/
 *   GET /catalog/productos/
 *   GET /catalog/variantes/
 *   GET /catalog/unidades-medida/
 *   GET /catalog/categorias/
 *   GET /catalog/subcategorias/
 *   GET /catalog/tallas/
 *   GET /catalog/servicios/
 *
 * Hoy el catálogo es de solo lectura (`405` en métodos de escritura). La
 * Fase 2 agregará el CRUD real (RF-10) sobre estas mismas rutas.
 */

import { http } from "../../../services/http";
import { peticion } from "../../../services/errores";
import { limpiarParametros } from "../../../utils/consulta";
import { normalizarPagina, parametrosPagina } from "../../../utils/paginacion";

export const RUTAS_CATALOGO = Object.freeze({
  materiales: "/catalog/materiales/",
  productos: "/catalog/productos/",
  variantes: "/catalog/variantes/",
  unidadesMedida: "/catalog/unidades-medida/",
  categorias: "/catalog/categorias/",
  subcategorias: "/catalog/subcategorias/",
  tallas: "/catalog/tallas/",
  servicios: "/catalog/servicios/",
});

/** Lista paginada genérica del catálogo. */
async function listar(ruta, filtros = {}, mensaje) {
  const { page = 1, ...resto } = filtros;
  const params = limpiarParametros({ ...resto, ...parametrosPagina(page) });

  const { data } = await peticion(
    http.get(ruta, { params }),
    mensaje || "No se pudo cargar el catálogo."
  );

  return normalizarPagina(data, page);
}

/** Materiales: `codigo`, `nombre`, `categoria`, `unidad_medida`, `es_continuo`, `stock_minimo_global`. */
export function listarMateriales(filtros = {}) {
  return listar(
    RUTAS_CATALOGO.materiales,
    filtros,
    "No se pudieron cargar los materiales."
  );
}

/** Productos: `codigo`, `nombre`, `descripcion`, `subcategoria`, `tipo`. */
export function listarProductos(filtros = {}) {
  return listar(
    RUTAS_CATALOGO.productos,
    filtros,
    "No se pudieron cargar los productos."
  );
}

/** Variantes stockeables: `producto`, `talla`, `color`, `sku`, `codigo_barras`. */
export function listarVariantes(filtros = {}) {
  return listar(
    RUTAS_CATALOGO.variantes,
    filtros,
    "No se pudieron cargar las variantes."
  );
}

/** Unidades de medida (`codigo`, `nombre`, `permite_decimales`). */
export function listarUnidadesMedida(filtros = {}) {
  return listar(
    RUTAS_CATALOGO.unidadesMedida,
    filtros,
    "No se pudieron cargar las unidades de medida."
  );
}

/** Categorías del catálogo (`id`, `nombre`, `tipo`). */
export function listarCategorias(filtros = {}) {
  return listar(
    RUTAS_CATALOGO.categorias,
    filtros,
    "No se pudieron cargar las categorías."
  );
}

/** Subcategorías con su categoría (`categoria`, `categoria_nombre`, `nombre`). */
export function listarSubcategorias(filtros = {}) {
  return listar(
    RUTAS_CATALOGO.subcategorias,
    filtros,
    "No se pudieron cargar las subcategorías."
  );
}

/** Tallas (`codigo`, `nombre`, `orden`). */
export function listarTallas(filtros = {}) {
  return listar(
    RUTAS_CATALOGO.tallas,
    filtros,
    "No se pudieron cargar las tallas."
  );
}

/** Servicios (`nombre`, `descripcion`, `unidad_medida`). */
export function listarServicios(filtros = {}) {
  return listar(
    RUTAS_CATALOGO.servicios,
    filtros,
    "No se pudieron cargar los servicios."
  );
}
