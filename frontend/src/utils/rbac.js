/**
 * rbac.js — Matriz de permisos por rol (frontend).
 *
 * Roles de `core.Usuario`: `admin`, `gerente`, `operario`, `vendedor`.
 * Estos helpers solo ocultan o habilitan acciones en la UI; el backend sigue
 * siendo la autoridad real (puede responder 403 aunque la UI lo permita).
 *
 * Matriz acordada en contexto.md (sección 3.3):
 *   - vendedor: lectura de Catálogo, Lotes, Transferencias, Stock, Niveles
 *     mínimos y Alertas. Sin Movimientos ni Consolidado/Valorización.
 *   - operario: Lotes (crear, entrada, consumo), Transferencias (crear, editar,
 *     despachar, recibir, rechazar), Movimientos, Niveles mínimos y Alertas.
 *     Sin desperdicio/estado de lotes, sin administrar niveles mínimos y sin
 *     Consolidado/Valorización.
 *   - admin / gerente: acceso total.
 */

export const ROLES = Object.freeze({
  ADMIN: "admin",
  GERENTE: "gerente",
  OPERARIO: "operario",
  VENDEDOR: "vendedor",
});

export const LISTA_ROLES = Object.freeze(Object.values(ROLES));

/** Acciones que la UI puede consultar antes de mostrar un control. */
export const ACCIONES = Object.freeze({
  VER_CATALOGO: "ver_catalogo",
  VER_STOCK: "ver_stock",

  VER_LOTES: "ver_lotes",
  CREAR_LOTE: "crear_lote",
  REGISTRAR_ENTRADA: "registrar_entrada",
  REGISTRAR_CONSUMO: "registrar_consumo",
  MARCAR_DESPERDICIO: "marcar_desperdicio",
  CAMBIAR_ESTADO_LOTE: "cambiar_estado_lote",

  VER_TRANSFERENCIAS: "ver_transferencias",
  CREAR_TRANSFERENCIA: "crear_transferencia",
  EDITAR_TRANSFERENCIA: "editar_transferencia",
  DESPACHAR_TRANSFERENCIA: "despachar_transferencia",
  RECIBIR_TRANSFERENCIA: "recibir_transferencia",
  RECHAZAR_TRANSFERENCIA: "rechazar_transferencia",

  VER_MOVIMIENTOS: "ver_movimientos",
  VER_NIVELES_MINIMOS: "ver_niveles_minimos",
  GESTIONAR_NIVELES_MINIMOS: "gestionar_niveles_minimos",
  VER_ALERTAS: "ver_alertas",
  VER_CONSOLIDADO: "ver_consolidado",
  VER_VALORIZACION: "ver_valorizacion",
});

const TODAS = Object.values(ACCIONES);

/** Acciones de lectura que comparten todos los roles. */
const LECTURA_BASE = [
  ACCIONES.VER_CATALOGO,
  ACCIONES.VER_STOCK,
  ACCIONES.VER_LOTES,
  ACCIONES.VER_TRANSFERENCIAS,
  ACCIONES.VER_NIVELES_MINIMOS,
  ACCIONES.VER_ALERTAS,
];

/** Acciones de lectura del inventario que no tiene el vendedor. */
const LECTURA_INVENTARIO = [...LECTURA_BASE, ACCIONES.VER_MOVIMIENTOS];

const OPERACION_LOTES = [
  ...LECTURA_INVENTARIO,
  ACCIONES.CREAR_LOTE,
  ACCIONES.REGISTRAR_ENTRADA,
  ACCIONES.REGISTRAR_CONSUMO,
];

const OPERACION_TRANSFERENCIAS = [
  ACCIONES.CREAR_TRANSFERENCIA,
  ACCIONES.EDITAR_TRANSFERENCIA,
  ACCIONES.DESPACHAR_TRANSFERENCIA,
  ACCIONES.RECIBIR_TRANSFERENCIA,
  ACCIONES.RECHAZAR_TRANSFERENCIA,
];

const MATRIZ_PERMISOS = {
  [ROLES.ADMIN]: TODAS,
  [ROLES.GERENTE]: TODAS,
  [ROLES.OPERARIO]: [...OPERACION_LOTES, ...OPERACION_TRANSFERENCIAS],
  [ROLES.VENDEDOR]: LECTURA_BASE,
};

/** Permisos de un rol como `Set` (consulta O(1)). */
const CONJUNTOS = Object.fromEntries(
  Object.entries(MATRIZ_PERMISOS).map(([rol, acciones]) => [rol, new Set(acciones)])
);

/** Normaliza el rol (tolera mayúsculas o `null`). */
export function normalizarRol(rol) {
  const valor = String(rol ?? "").trim().toLowerCase();
  return LISTA_ROLES.includes(valor) ? valor : null;
}

/** True si `rol` es uno de los cuatro roles del sistema. */
export function esRolValido(rol) {
  return normalizarRol(rol) !== null;
}

/**
 * ¿El rol puede ejecutar la acción?
 * @param {string|null|undefined} rol
 * @param {string} accion — una de `ACCIONES`.
 */
export function puede(rol, accion) {
  const normalizado = normalizarRol(rol);
  if (!normalizado) return false;
  return CONJUNTOS[normalizado]?.has(accion) ?? false;
}

/** Lista de acciones permitidas para el rol. */
export function accionesDe(rol) {
  const normalizado = normalizarRol(rol);
  return normalizado ? [...(CONJUNTOS[normalizado] ?? [])] : [];
}

/** True si el rol es `admin` o `gerente` (acceso total). */
export function esAdminOGerente(rol) {
  const normalizado = normalizarRol(rol);
  return normalizado === ROLES.ADMIN || normalizado === ROLES.GERENTE;
}

/** True si el rol solo puede leer (vendedor). */
export function esSoloLectura(rol) {
  return normalizarRol(rol) === ROLES.VENDEDOR;
}

/**
 * Devuelve un objeto con banderas por acción, útil para desestructurar en JSX.
 * @param {string|null|undefined} rol
 * @returns {Record<string, boolean>}
 */
export function permisosDe(rol) {
  return Object.fromEntries(TODAS.map((accion) => [accion, puede(rol, accion)]));
}
