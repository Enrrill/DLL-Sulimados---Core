/**
 * relaciones.js — Lectura tolerante de ForeignKeys en respuestas DRF.
 *
 * Una relación puede venir como id (`local: 3`), como objeto anidado
 * (`local: { id, codigo, nombre }`) o como campo plano (`local_id`).
 */

/** Devuelve el id de una relación. */
export function idRelacion(registro, campo) {
  const valor = registro?.[campo];

  if (valor === undefined || valor === null) {
    return registro?.[`${campo}_id`] ?? null;
  }

  if (typeof valor === "object") {
    return valor.id ?? valor[`${campo}_id`] ?? registro?.[`${campo}_id`] ?? null;
  }

  return valor;
}

/** Devuelve el objeto de una relación o `null` si solo vino el id. */
export function objetoRelacion(registro, campo) {
  const valor = registro?.[campo];
  return valor && typeof valor === "object" ? valor : null;
}
