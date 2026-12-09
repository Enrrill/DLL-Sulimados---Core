/**
 * locales.js — Resolución de locales para los selectores de Inventario.
 *
 * Estrategia acordada (contexto.md, sección 3.3):
 *   1. Si el usuario tiene `local` / `local_info`, ese local siempre está.
 *   2. Se intenta el maestro `GET /api/v1/core/locales/` si está disponible.
 *   3. Si el maestro no existe, falla (403/404) o viene vacío, se extraen los
 *      pares únicos `{ id, codigo, nombre }` de `/inventory/lotes/`,
 *      `/inventory/guias-transferencia/` y `/inventory/niveles-minimos/`.
 *
 * La UI muestra exactamente lo que devuelve la API; no se infiere alcance
 * local. Para usuarios globales (`es_global`) que envían una transferencia a
 * una sucursal sin movimientos previos, la pantalla de Transferencias puede
 * ofrecer un input numérico de respaldo para `local_destino`.
 */

import { http } from "./http";
import { cacheLocales } from "./localesCache";
import { useAuth } from "../hooks/useAuth";
import { extraerResultados, TAMANO_PAGINA } from "../utils/paginacion";

const RUTA_MAESTRO = "/core/locales/";
const RUTAS_RESPALDO = [
  "/inventory/lotes/",
  "/inventory/guias-transferencia/",
  "/inventory/niveles-minimos/",
];

const MAX_PAGINAS_RESPALDO = 5;

/** Clave única para deduplicar locales. */
function claveLocal(local) {
  if (local.id != null) return `id:${local.id}`;
  if (local.codigo) return `codigo:${local.codigo}`;
  return `nombre:${local.nombre}`;
}

/**
 * Normaliza un local desde un objeto anidado (`local`, `local_info`, etc.)
 * o desde campos planos (`local_codigo`, `local_nombre`).
 * @param {unknown} valor
 * @param {{ id?: number|string, codigo?: string, nombre?: string }} [extra]
 * @returns {{ id: number|string|null, codigo: string, nombre: string }|null}
 */
export function normalizarLocal(valor, extra = {}) {
  let id = extra.id ?? null;
  let codigo = extra.codigo ?? "";
  let nombre = extra.nombre ?? "";

  if (valor && typeof valor === "object") {
    id = valor.id ?? valor.local ?? valor.local_id ?? id;
    codigo = valor.codigo ?? valor.local_codigo ?? codigo;
    nombre = valor.nombre ?? valor.local_nombre ?? nombre;
  } else if (typeof valor === "number" || typeof valor === "string") {
    id = valor;
  }

  if (id == null && !codigo && !nombre) return null;

  return {
    id: id ?? null,
    codigo: codigo ?? "",
    nombre: nombre ?? "",
  };
}

/** Agrega un local evitando duplicados y completando datos faltantes. */
export function agregarLocal(lista, local) {
  if (!local) return lista;

  const clave = claveLocal(local);
  const existente = lista.find((elemento) => claveLocal(elemento) === clave);

  if (existente) {
    existente.id = existente.id ?? local.id;
    existente.codigo = existente.codigo || local.codigo;
    existente.nombre = existente.nombre || local.nombre;
    return lista;
  }

  lista.push({ ...local });
  return lista;
}

/** Etiqueta legible: "CCS - Centro" o "Centro" si no hay código. */
export function etiquetaLocal(local) {
  if (!local) return "—";
  if (local.codigo && local.nombre) return `${local.codigo} - ${local.nombre}`;
  if (local.nombre) return local.nombre;
  if (local.codigo) return local.codigo;
  return local.id != null ? `Local ${local.id}` : "—";
}

/** Opciones para `<CampoSelect>` ({ valor, etiqueta }). */
export function opcionesLocales(locales = []) {
  return locales.map((local) => ({
    valor: local.id ?? local.codigo ?? local.nombre,
    etiqueta: etiquetaLocal(local),
  }));
}

/** Locales que pueden aparecer dentro de un registro de inventario. */
const CAMPOS_LOCAL = ["local", "local_info", "local_origen", "local_destino"];

/**
 * Extrae todos los locales mencionados por un registro (lote, guía, nivel).
 * @param {object} registro
 * @returns {Array<{ id, codigo, nombre }>}
 */
export function extraerLocalesDeRegistro(registro) {
  if (!registro || typeof registro !== "object") return [];

  const locales = [];

  for (const campo of CAMPOS_LOCAL) {
    const valor = registro[campo];
    if (valor == null) continue;

    const local = normalizarLocal(valor, {
      id: registro[`${campo}_id`] ?? (campo === "local" ? registro.local : undefined),
      codigo: registro[`${campo}_codigo`],
      nombre: registro[`${campo}_nombre`],
    });

    agregarLocal(locales, local);
  }

  return locales;
}

/** Extrae y deduplica locales de una lista de registros. */
export function extraerLocalesDeRegistros(registros = []) {
  const locales = [];
  registros.forEach((registro) => {
    extraerLocalesDeRegistro(registro).forEach((local) => agregarLocal(locales, local));
  });
  return ordenarLocales(locales);
}

/** Ordena por código y luego por nombre (no muta la lista original). */
export function ordenarLocales(locales = []) {
  return [...locales].sort((a, b) => {
    const codigo = String(a.codigo ?? "").localeCompare(String(b.codigo ?? ""), "es");
    if (codigo !== 0) return codigo;
    return String(a.nombre ?? "").localeCompare(String(b.nombre ?? ""), "es");
  });
}

/**
 * Local del usuario autenticado (o ninguno si es global sin `local`).
 * @returns {Array<{ id, codigo, nombre }>}
 */
export function localesDelUsuario() {
  const usuario = useAuth.getState().usuario;
  if (!usuario?.local && !usuario?.local_info) return [];

  const local = normalizarLocal(usuario.local_info, {
    id: usuario.local,
    codigo: usuario.local_info?.codigo,
    nombre: usuario.local_info?.nombre,
  });

  return local ? [{ ...local, esLocalUsuario: true }] : [];
}

/** Intenta cargar el maestro de locales; nunca lanza error (403/404 → []). */
export async function obtenerLocalesMaestros({ refrescar = false } = {}) {
  if (refrescar) {
    cacheLocales.maestros = null;
    cacheLocales.solicitud = null;
  }
  if (cacheLocales.maestros) return cacheLocales.maestros;
  if (cacheLocales.solicitud) return cacheLocales.solicitud;

  cacheLocales.solicitud = (async () => {
    try {
      const { data } = await http.get(RUTA_MAESTRO, {
        params: { page_size: 100 },
      });
      const locales = [];
      extraerResultados(data).forEach((registro) => {
        agregarLocal(locales, normalizarLocal(registro));
      });
      cacheLocales.maestros = ordenarLocales(locales);
      return cacheLocales.maestros;
    } catch {
      // El endpoint puede no existir o estar restringido: se usa el respaldo.
      cacheLocales.maestros = [];
      return cacheLocales.maestros;
    } finally {
      cacheLocales.solicitud = null;
    }
  })();

  return cacheLocales.solicitud;
}

/** Pide todas las páginas (hasta el tope) de una ruta de inventario. */
async function recolectarDeRuta(ruta) {
  const locales = [];
  let url = ruta;
  let pagina = 0;

  while (url && pagina < MAX_PAGINAS_RESPALDO) {
    const { data } = await http.get(url, {
      params: pagina === 0 ? { page_size: TAMANO_PAGINA } : undefined,
    });

    extraerResultados(data).forEach((registro) => {
      extraerLocalesDeRegistro(registro).forEach((local) => agregarLocal(locales, local));
    });

    url = data?.next ?? null;
    pagina += 1;
  }

  return locales;
}

/**
 * Respaldo: extrae locales de lotes, guías y niveles mínimos.
 * Los endpoints que fallen (403/404/red) simplemente se omiten.
 */
export async function recolectarLocalesDeApi() {
  const resultados = await Promise.allSettled(RUTAS_RESPALDO.map(recolectarDeRuta));
  const locales = [];

  resultados.forEach((resultado) => {
    if (resultado.status !== "fulfilled") return;
    resultado.value.forEach((local) => agregarLocal(locales, local));
  });

  return ordenarLocales(locales);
}

/**
 * Resuelve la lista final de locales para un selector.
 *
 * @param {object} [opciones]
 * @param {object[]} [opciones.registros] — lotes/guías/niveles ya cargados.
 * @param {boolean} [opciones.incluirMaestros=true] — consultar `/core/locales/`.
 * @param {boolean} [opciones.incluirRespaldoApi=true] — extraer de inventario si no hay maestro.
 * @param {boolean} [opciones.incluirUsuario=true] — incluir el local del usuario.
 * @param {boolean} [opciones.refrescarMaestros=false]
 * @returns {Promise<Array<{ id, codigo, nombre }>>}
 */
export async function resolverLocales(opciones = {}) {
  const {
    registros = [],
    incluirMaestros = true,
    incluirRespaldoApi = true,
    incluirUsuario = true,
    refrescarMaestros = false,
  } = opciones;

  const locales = [];

  if (incluirUsuario) {
    localesDelUsuario().forEach((local) => agregarLocal(locales, local));
  }

  let maestros = [];
  if (incluirMaestros) {
    maestros = await obtenerLocalesMaestros({ refrescar: refrescarMaestros });
    maestros.forEach((local) => agregarLocal(locales, local));
  }

  extraerLocalesDeRegistros(registros).forEach((local) => agregarLocal(locales, local));

  // Solo se consulta el respaldo si no hubo maestro y no llegaron registros.
  if (incluirRespaldoApi && incluirMaestros && maestros.length === 0 && registros.length === 0) {
    try {
      const respaldo = await recolectarLocalesDeApi();
      respaldo.forEach((local) => agregarLocal(locales, local));
    } catch {
      // Sin datos de respaldo: queda al menos el local del usuario.
    }
  }

  return ordenarLocales(locales);
}

/** Limpia la caché (p. ej. al cerrar sesión o cambiar de usuario). */
export { invalidarCacheLocales } from "./localesCache";
