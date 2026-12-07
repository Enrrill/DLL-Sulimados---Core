/**
 * alertas.js — Clasificación de severidad de las alertas de stock.
 *
 * La API entrega `cantidad_disponible`, `cantidad_minima` y `faltante` como
 * decimales string. La severidad es una ayuda visual del frontend:
 *   - `critica`: no hay existencias disponibles.
 *   - `alta`   : falta al menos el 75 % del mínimo.
 *   - `media`  : falta entre el 40 % y el 75 % del mínimo.
 *   - `baja`   : falta menos del 40 % del mínimo.
 */

import { compararDecimales, restarDecimales } from "../../../utils/decimales";

export const SEVERIDADES_ALERTA = Object.freeze([
  "critica",
  "alta",
  "media",
  "baja",
]);

export const ETIQUETAS_SEVERIDAD = Object.freeze({
  critica: "Crítica",
  alta: "Alta",
  media: "Media",
  baja: "Baja",
});

export const OPCIONES_SEVERIDAD = Object.freeze(
  SEVERIDADES_ALERTA.map((valor) => ({
    valor,
    etiqueta: ETIQUETAS_SEVERIDAD[valor],
  }))
);

/** Faltante de una alerta (campo del backend o cálculo decimal seguro). */
export function faltanteAlerta(alerta) {
  const directo = alerta?.faltante;
  if (directo !== undefined && directo !== null && directo !== "") return directo;

  const minima = alerta?.cantidad_minima;
  const disponible = alerta?.cantidad_disponible;
  if (minima == null || disponible == null) return null;

  return restarDecimales(minima, disponible);
}

/** Severidad visual de una alerta. */
export function severidadAlerta(alerta) {
  const disponible = alerta?.cantidad_disponible;
  const minima = alerta?.cantidad_minima;

  if (disponible != null && compararDecimales(disponible, "0") <= 0) {
    return "critica";
  }

  const minimaNumero = Number(String(minima ?? "").replace(",", "."));
  const disponibleNumero = Number(String(disponible ?? "").replace(",", "."));

  if (!Number.isFinite(minimaNumero) || !Number.isFinite(disponibleNumero)) {
    return "media";
  }

  if (minimaNumero <= 0) return disponibleNumero <= 0 ? "critica" : "baja";

  const faltante = Math.max(0, minimaNumero - disponibleNumero);
  const proporcion = faltante / minimaNumero;

  if (proporcion >= 0.75) return "alta";
  if (proporcion >= 0.4) return "media";
  return "baja";
}

/** Alcance de la alerta: `GLOBAL` cuando no tiene local. */
export function alcanceAlerta(alerta) {
  if (alerta?.alcance) return alerta.alcance;
  return alerta?.local == null ? "GLOBAL" : "LOCAL";
}
