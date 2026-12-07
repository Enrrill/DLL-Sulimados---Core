/**
 * BadgeStock.jsx — Indicador visual de nivel de stock.
 *
 * Lógica de colores (según prototipo Figma y paleta del sistema):
 *   - cantidad === 0              → rojo  (--color-peligro / bg-peligro-fondo)
 *   - 0 < cantidad < stock_minimo → ámbar (--color-alerta  / bg-alerta-fondo)
 *   - cantidad >= stock_minimo    → gris neutro (normal)
 *
 * Props:
 *   cantidad     : number — existencias actuales
 *   stockMinimo  : number — umbral de alerta
 *   unidadMedida : string — ej. "unidad", "metro", "kg"
 */

import { cantidad as formatCantidad } from "../../../utils/formato";

const ESTILOS = {
  agotado: "bg-peligro-fondo text-peligro font-semibold",
  bajo:    "bg-alerta-fondo  text-alerta  font-semibold",
  normal:  "bg-chip          text-texto   font-medium",
};

function nivelStock(cant, min) {
  if (cant === 0)       return "agotado";
  if (cant < min)       return "bajo";
  return "normal";
}

export function BadgeStock({ cantidad, stockMinimo, unidadMedida }) {
  const cant  = Number(cantidad)    || 0;
  const min   = Number(stockMinimo) || 0;
  const nivel = nivelStock(cant, min);
  const estilo = ESTILOS[nivel];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-campo px-2 py-0.5 text-xs tabular-nums ${estilo}`}
      title={nivel === "agotado" ? "Sin existencia" : nivel === "bajo" ? "Bajo inventario" : "Stock normal"}
    >
      {formatCantidad(cant)}
      {unidadMedida && (
        <span className="font-normal opacity-75">{unidadMedida}</span>
      )}
    </span>
  );
}
