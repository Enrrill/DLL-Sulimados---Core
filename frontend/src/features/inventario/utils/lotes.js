/**
 * lotes.js — Catálogos y etiquetas compartidas por la pantalla de lotes.
 */

import { ESTADOS_LOTE, ORIGENES_LOTE } from "../api/inventarioService";

export const ORIGENES_LOTE_OPCIONES = Object.freeze(
  ORIGENES_LOTE.map((origen) => ({
    valor: origen,
    etiqueta: {
      DIRECTA: "Directa",
      COMPRA: "Compra",
      TRANSFERENCIA: "Transferencia",
      DEVOLUCION: "Devolución",
    }[origen] ?? origen,
  }))
);

export const ESTADOS_LOTE_OPCIONES = Object.freeze(
  ESTADOS_LOTE.map((estado) => ({ valor: estado, etiqueta: estado }))
);

/** Código del material del lote (campo plano o relación anidada). */
export function codigoMaterialLote(lote) {
  if (lote?.material_codigo) return lote.material_codigo;
  if (lote?.material && typeof lote.material === "object") {
    return lote.material.codigo ?? "";
  }
  return "";
}

/** Nombre del material del lote (campo plano o relación anidada). */
export function nombreMaterialLote(lote) {
  if (lote?.material_nombre) return lote.material_nombre;
  if (lote?.material && typeof lote.material === "object") {
    return lote.material.nombre ?? "";
  }
  return "";
}

/** Etiqueta legible de un lote para encabezados de modales. */
export function etiquetaLote(lote) {
  if (!lote) return "—";
  const material = [codigoMaterialLote(lote), nombreMaterialLote(lote)]
    .filter(Boolean)
    .join(" - ");

  return [`Lote ${lote.numero_lote ?? "—"}`, material].filter(Boolean).join(" · ");
}

/** True si el lote es de un material continuo. */
export function esLoteContinuo(lote) {
  if (typeof lote?.es_continuo === "boolean") return lote.es_continuo;
  if (lote?.material && typeof lote.material === "object") {
    return Boolean(lote.material.es_continuo);
  }
  return false;
}
