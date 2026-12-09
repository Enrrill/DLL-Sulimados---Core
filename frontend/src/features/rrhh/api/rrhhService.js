import { http } from "../../../services/http";
import { peticion } from "../../../services/errores";
import { cargarPaginasCompletas } from "../../../services/paginacionApi";
import { limpiarParametros } from "../../../utils/consulta";
import { normalizarPagina, parametrosPagina } from "../../../utils/paginacion";

const TRABAJADORES = "/hr/trabajadores/";
const ASIGNACIONES = "/hr/trabajador-locales/";

export const CARGOS_TRABAJADOR = Object.freeze([
  { valor: "IMPRESOR", etiqueta: "Impresor" },
  { valor: "VENDEDOR", etiqueta: "Vendedor" },
  { valor: "DISENADOR", etiqueta: "Diseñador" },
  { valor: "PLANCHADOR", etiqueta: "Planchador" },
  { valor: "CONFECCIONADOR", etiqueta: "Confeccionador" },
]);

export function etiquetaCargo(cargo) {
  return (
    CARGOS_TRABAJADOR.find((opcion) => opcion.valor === cargo)?.etiqueta ??
    cargo ??
    "—"
  );
}

export async function listarTrabajadores({
  page = 1,
  search = "",
  cargo = "",
  activo = "",
} = {}) {
  const params = limpiarParametros({
    search,
    cargo,
    activo,
    ...parametrosPagina(page),
  });

  const { data } = await peticion(
    http.get(TRABAJADORES, { params }),
    "No se pudieron cargar los trabajadores."
  );

  return normalizarPagina(data, page);
}

export async function listarTodosLosTrabajadores({ activo = true } = {}) {
  return cargarPaginasCompletas((page) =>
    http
      .get(TRABAJADORES, {
        params: limpiarParametros({ activo, page, page_size: 100 }),
      })
      .then((respuesta) => respuesta.data)
  );
}

export async function obtenerTrabajador(id) {
  const { data } = await peticion(
    http.get(`${TRABAJADORES}${id}/`),
    "No se pudo cargar el trabajador."
  );
  return data;
}

export async function crearTrabajador(datos) {
  const { data } = await peticion(
    http.post(TRABAJADORES, datos),
    "No se pudo crear el trabajador."
  );
  return data;
}

export async function actualizarTrabajador(id, datos) {
  const { data } = await peticion(
    http.patch(`${TRABAJADORES}${id}/`, datos),
    "No se pudo actualizar el trabajador."
  );
  return data;
}

export async function desactivarTrabajador(id) {
  await peticion(
    http.delete(`${TRABAJADORES}${id}/`),
    "No se pudo desactivar el trabajador."
  );
}

export async function activarTrabajador(id) {
  const { data } = await peticion(
    http.post(`${TRABAJADORES}${id}/activar/`),
    "No se pudo reactivar el trabajador."
  );
  return data;
}

export async function crearAsignacion(datos) {
  const { data } = await peticion(
    http.post(ASIGNACIONES, datos),
    "No se pudo asignar el local."
  );
  return data;
}

export async function actualizarAsignacion(id, datos) {
  const { data } = await peticion(
    http.patch(`${ASIGNACIONES}${id}/`, datos),
    "No se pudo actualizar la asignación."
  );
  return data;
}

export async function desactivarAsignacion(id) {
  await peticion(
    http.delete(`${ASIGNACIONES}${id}/`),
    "No se pudo dar de baja la asignación."
  );
}

export async function marcarPrincipal(id) {
  const { data } = await peticion(
    http.post(`${ASIGNACIONES}${id}/marcar-principal/`),
    "No se pudo marcar el local principal."
  );
  return data;
}
