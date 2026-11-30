/**
 * FiltrosInventario.jsx — Barra de filtros de la vista principal de inventario.
 *
 * Filtros disponibles:
 *   - Búsqueda en tiempo real por descripción (input text).
 *   - Selector de categoría (select nativo).
 *   - Selector de color (select nativo).
 *   - Casilla "Solo sin stock" (checkbox).
 *
 * Props recibidas desde useInventario / InventarioPage:
 *   busqueda, setBusqueda
 *   categoria, setCategoria
 *   color, setColor
 *   soloSinStock, setSoloSinStock
 *   categorias   : string[] — lista dinámica para el select
 *   colores      : string[] — lista dinámica para el select
 */

/** Clases compartidas para los selects del sistema. */
const claseSelect =
  "h-9 rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "focus:outline-none focus:border-marca-foco focus:ring-1 focus:ring-marca-foco " +
  "cursor-pointer transition-[border-color,box-shadow] duration-120";

export function FiltrosInventario({
  busqueda,
  setBusqueda,
  categoria,
  setCategoria,
  color,
  setColor,
  soloSinStock,
  setSoloSinStock,
  categorias,
  colores,
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-tarjeta border border-borde bg-superficie px-5 py-4 shadow-tarjeta">
      {/* ── Buscador ─────────────────────────────────────────────────── */}
      <div
        className={
          "flex h-9 flex-1 min-w-[180px] items-center gap-2 rounded-campo border " +
          "border-borde-fuerte bg-superficie px-3 " +
          "focus-within:border-marca-foco focus-within:ring-1 focus-within:ring-marca-foco " +
          "transition-[border-color,box-shadow] duration-120"
        }
      >
        {/* Icono lupa inline para no depender de Icono.jsx (no existe "buscar") */}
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
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Descripción del producto"
          aria-label="Buscar por descripción"
          className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-borde-fuerte"
        />
      </div>

      {/* ── Selector Categoría ───────────────────────────────────────── */}
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-texto-secundario leading-none">
          Categoría
        </label>
        <select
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

      {/* ── Selector Color ───────────────────────────────────────────── */}
      <div className="flex flex-col gap-1">
        <label className="text-xs font-medium text-texto-secundario leading-none">
          Color
        </label>
        <select
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className={claseSelect}
          aria-label="Filtrar por color"
        >
          <option value="">Todos</option>
          {colores.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* ── Casilla Solo sin stock ───────────────────────────────────── */}
      <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-texto self-end pb-0.5">
        <input
          type="checkbox"
          checked={soloSinStock}
          onChange={(e) => setSoloSinStock(e.target.checked)}
          className="size-4 rounded accent-marca cursor-pointer"
          aria-label="Mostrar solo productos sin stock"
        />
        Solo sin stock
      </label>
    </div>
  );
}
