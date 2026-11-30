/**
 * ColorDot.jsx — Punto circular con el color real del producto/insumo.
 *
 * Props:
 *   hex    : string — valor CSS del color (ej. "#C42B3C")
 *   nombre : string — nombre legible (ej. "Rojo")
 *
 * El punto tiene un borde sutil para que colores muy claros (blanco)
 * sean visibles sobre fondo blanco.
 */
export function ColorDot({ hex, nombre }) {
  return (
    <span className="flex items-center gap-2">
      <span
        className="inline-block size-3 shrink-0 rounded-full border border-borde"
        style={{ backgroundColor: hex ?? "#E5E7EB" }}
        aria-hidden="true"
      />
      <span>{nombre ?? "—"}</span>
    </span>
  );
}
