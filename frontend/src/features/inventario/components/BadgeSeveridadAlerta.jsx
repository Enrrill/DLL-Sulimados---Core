/**
 * BadgeSeveridadAlerta.jsx — Severidad visual de una alerta de stock.
 */

import { ETIQUETAS_SEVERIDAD } from "../utils/alertas";

const ESTILOS = {
  critica: "bg-peligro text-white",
  alta: "bg-alerta-fondo text-alerta",
  media: "bg-info-fondo text-info",
  baja: "bg-exito-fondo text-exito",
};

export function BadgeSeveridadAlerta({ severidad }) {
  const clase = ESTILOS[severidad] ?? "bg-chip text-texto-secundario";

  return (
    <span
      className={`inline-flex rounded-campo px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${clase}`}
    >
      {ETIQUETAS_SEVERIDAD[severidad] ?? severidad ?? "—"}
    </span>
  );
}
