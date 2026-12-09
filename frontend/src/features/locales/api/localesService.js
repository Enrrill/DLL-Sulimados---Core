import { http } from "../../../services/http";
import { peticion } from "../../../services/errores";
import { cargarPaginasCompletas } from "../../../services/paginacionApi";
import { limpiarParametros } from "../../../utils/consulta";

const RUTA = "/core/locales/";

function ordenarLocales(locales) {
  return [...locales].sort((a, b) => {
    const codigo = String(a.codigo ?? "").localeCompare(String(b.codigo ?? ""), "es");
    if (codigo !== 0) return codigo;
    return String(a.nombre ?? "").localeCompare(String(b.nombre ?? ""), "es");
  });
}

function deduplicarLocales(locales) {
  return [...new Map(locales.map((local) => [local.id, local])).values()];
}

async function cargarPorEstado(activo) {
  return cargarPaginasCompletas((page) =>
    http
      .get(RUTA, { params: limpiarParametros({ activo, page, page_size: 100 }) })
      .then((respuesta) => respuesta.data)
  );
}

/**
 * Devuelve locales para la administración.
 * `estado`: "activos" | "inactivos" | "todos".
 */
export async function listarLocales({ estado = "activos" } = {}) {
  if (estado === "todos") {
    const [activos, inactivos] = await Promise.all([
      cargarPorEstado(true),
      cargarPorEstado(false),
    ]);
    return ordenarLocales(deduplicarLocales([...activos, ...inactivos]));
  }

  return ordenarLocales(deduplicarLocales(await cargarPorEstado(estado !== "inactivos")));
}

export async function crearLocal(datos) {
  const { data } = await peticion(
    http.post(RUTA, datos),
    "No se pudo crear el local."
  );
  return data;
}

export async function actualizarLocal(id, datos) {
  const { data } = await peticion(
    http.patch(`${RUTA}${id}/`, datos),
    "No se pudo actualizar el local."
  );
  return data;
}

export async function desactivarLocal(id) {
  await peticion(
    http.delete(`${RUTA}${id}/`),
    "No se pudo desactivar el local."
  );
}

export async function reactivarLocal(id) {
  const { data } = await peticion(
    http.post(`${RUTA}${id}/reactivar/`),
    "No se pudo reactivar el local."
  );
  return data;
}
