/**
 * FiltrosInventario.jsx — Barra de filtros de la vista de catálogo.
 *
 * Filtros disponibles:
 *   - Búsqueda por código/nombre/descripción (etiqueta "Buscar" visible).
 *   - Selector de categoría.
 *   - Selector de color (solo pestaña *Productos*; en *Materia prima* se oculta).
 *   - Casilla "Solo sin stock" opcional (desactivada en la vista de catálogo).
 *
 * El catálogo es de solo lectura: esta barra únicamente filtra en memoria los
 * datos que ya devolvió la API.
 */

import { useId } from "react";

/** Clases compartidas para los selects del sistema. */
const claseSelect =
  "h-9 rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "focus:outline-none focus:border-marca-foco focus:ring-1 focus:ring-marca-foco " +
  "cursor-pointer transition-[border-color,box-shadow] duration-120";

const claseEtiqueta = "text-xs font-medium leading-none text-texto-secundario";

export function FiltrosInventario({
  busqueda,
  setBusqueda,
  categoria,
  setCategoria,
  color = "",
  setColor,
  soloSinStock = false,
  setSoloSinStock,
  categorias = [],
  colores = [],
  mostrarColor = true,
  mostrarSinStock = false,
  placeholderBusqueda = "Código, nombre o variante",
}) {
  const idBase = useId();
  const idBusqueda = `${idBase}-busqueda`;
  const idCategoria = `${idBase}-categoria`;
  const idColor = `${idBase}-color`;

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-tarjeta border border-borde bg-superficie px-5 py-4 shadow-tarjeta">
      {/* ── Buscador ─────────────────────────────────────────────────── */}
      <div className="flex min-w-[200px] flex-1 flex-col gap-1.5">
        <label htmlFor={idBusqueda} className={claseEtiqueta}>
          Buscar
        </label>
        <div
          className={
            "flex h-9 items-center gap-2 rounded-campo border " +
            "border-borde-fuerte bg-superficie px-3 " +
            "focus-within:border-marca-foco focus-within:ring-1 focus-within:ring-marca-foco " +
            "transition-[border-color,box-shadow] duration-120"
          }
        >
          <svg
            viewBox="0 0 24 24"
            width={15}
            height={15}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0 text-icono"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
          </svg>

          <input
            id={idBusqueda}
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder={placeholderBusqueda}
            className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-borde-fuerte"
          />
        </div>
      </div>

      {/* ── Selector Categoría ───────────────────────────────────────── */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={idCategoria} className={claseEtiqueta}>
          Categoría
        </label>
        <select
          id={idCategoria}
          value={categoria}
          onChange={(e) => setCategoria(e.target.value)}
          className={claseSelect}
          aria-label="Filtrar por categoría"
        >
          <option value="">Todas</option>
          {categorias.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* ── Selector Color (solo productos) ─────────────────────────── */}
      {mostrarColor && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={idColor} className={claseEtiqueta}>
            Color
          </label>
          <select
            id={idColor}
            value={color}
            onChange={(e) => setColor?.(e.target.value)}
            className={claseSelect}
            aria-label="Filtrar por color de variante"
          >
            <option value="">Todos</option>
            {colores.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* ── Casilla Solo sin stock (opcional) ───────────────────────── */}
      {mostrarSinStock && (
        <label className="flex h-9 cursor-pointer select-none items-center gap-2 text-sm text-texto">
          <input
            type="checkbox"
            checked={soloSinStock}
            onChange={(e) => setSoloSinStock?.(e.target.checked)}
            className="size-4 cursor-pointer rounded accent-marca"
            aria-label="Mostrar solo productos sin stock"
          />
          Solo sin stock
        </label>
      )}
    </div>
  );
}
