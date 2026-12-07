/**
 * FiltrosValorizacion.jsx — Filtro de `material` para valorización.
 *
 * El local activo se elige en la barra superior global (`TopBar`); los
 * montos se expresan siempre en USD.
 */

import { useId } from "react";

const claseSelect =
  "h-9 min-w-[150px] rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "transition-[border-color,box-shadow] duration-120 focus:outline-none " +
  "focus:border-marca-foco focus:ring-1 focus:ring-marca-foco cursor-pointer";

const claseEtiqueta = "text-xs font-medium leading-none text-texto-secundario";

export function FiltrosValorizacion({
  filtros,
  setFiltro,
  limpiarFiltros,
  opcionesMaterial = [],
}) {
  const idBase = useId();
  const hayFiltros = Boolean(filtros.material);

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-tarjeta border border-borde bg-superficie px-5 py-4 shadow-tarjeta">
      <div className="flex min-w-[240px] flex-1 flex-col gap-1.5">
        <label htmlFor={`${idBase}-material`} className={claseEtiqueta}>
          Material
        </label>
        <select
          id={`${idBase}-material`}
          value={filtros.material}
          onChange={(e) => setFiltro("material")(e.target.value)}
          className={claseSelect}
        >
          <option value="">Todos</option>
          {opcionesMaterial.map((material) => (
            <option key={material.valor} value={material.valor}>
              {material.etiqueta}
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
