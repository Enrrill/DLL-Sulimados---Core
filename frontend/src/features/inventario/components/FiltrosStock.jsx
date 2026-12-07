/**
 * FiltrosStock.jsx — Búsqueda y local para el stock por sucursal.
 *
 * `local` y `search` se envían a `GET /inventory/stocks/`. Los usuarios que
 * no son globales ven únicamente su local (el backend acota el queryset).
 */

import { useId } from "react";

const claseSelect =
  "h-9 min-w-[180px] rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "transition-[border-color,box-shadow] duration-120 focus:outline-none " +
  "focus:border-marca-foco focus:ring-1 focus:ring-marca-foco cursor-pointer";

const claseEtiqueta = "text-xs font-medium leading-none text-texto-secundario";

export function FiltrosStock({
  filtros,
  setFiltro,
  limpiarFiltros,
  opcionesLocal = [],
  permitirTodos = true,
}) {
  const idBase = useId();
  const idBusqueda = `${idBase}-busqueda`;
  const idLocal = `${idBase}-local`;
  const hayFiltros = Boolean(filtros.search) || Boolean(filtros.local);

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-tarjeta border border-borde bg-superficie px-5 py-4 shadow-tarjeta">
      <div className="flex min-w-[220px] flex-1 flex-col gap-1.5">
        <label htmlFor={idBusqueda} className={claseEtiqueta}>
          Buscar
        </label>
        <input
          id={idBusqueda}
          type="search"
          value={filtros.search}
          onChange={(e) => setFiltro("search")(e.target.value)}
          placeholder="Código o nombre del ítem"
          className="h-9 rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto outline-none transition-[border-color,box-shadow] duration-120 placeholder:text-borde-fuerte focus:border-marca-foco focus:ring-1 focus:ring-marca-foco"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={idLocal} className={claseEtiqueta}>
          Local
        </label>
        <select
          id={idLocal}
          value={filtros.local}
          onChange={(e) => setFiltro("local")(e.target.value)}
          className={claseSelect}
        >
          {permitirTodos && <option value="">Todos</option>}
          {opcionesLocal.map((local) => (
            <option key={local.valor} value={local.valor}>
              {local.etiqueta}
            </option>
          ))}
        </select>
      </div>

      {hayFiltros && (
        <button
          type="button"
          onClick={limpiarFiltros}
          className="h-9 cursor-pointer rounded-campo px-2 text-sm font-medium text-marca hover:underline focus-visible:outline-marca"
        >
          Limpiar filtros
        </button>
      )}
    </div>
  );
}
