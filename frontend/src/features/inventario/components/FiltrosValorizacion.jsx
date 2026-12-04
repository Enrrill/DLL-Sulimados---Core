/**
 * FiltrosValorizacion.jsx — Filtros de `local`, `material` y `moneda`.
 */

import { useId } from "react";
import { MONEDAS_VALORIZACION } from "../api/inventarioService";

const claseSelect =
  "h-9 min-w-[150px] rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "transition-[border-color,box-shadow] duration-120 focus:outline-none " +
  "focus:border-marca-foco focus:ring-1 focus:ring-marca-foco cursor-pointer";

const claseEtiqueta = "text-xs font-medium leading-none text-texto-secundario";

export function FiltrosValorizacion({
  filtros,
  setFiltro,
  limpiarFiltros,
  opcionesLocal = [],
  opcionesMaterial = [],
}) {
  const idBase = useId();
  const hayFiltros = Boolean(filtros.local || filtros.material) || filtros.moneda !== "USD";

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-tarjeta border border-borde bg-superficie px-5 py-4 shadow-tarjeta">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idBase}-local`} className={claseEtiqueta}>
          Local
        </label>
        <select
          id={`${idBase}-local`}
          value={filtros.local}
          onChange={(e) => setFiltro("local")(e.target.value)}
          className={claseSelect}
        >
          <option value="">Todos</option>
          {opcionesLocal.map((local) => (
            <option key={local.valor} value={local.valor}>
              {local.etiqueta}
            </option>
          ))}
        </select>
      </div>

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

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idBase}-moneda`} className={claseEtiqueta}>
          Moneda
        </label>
        <select
          id={`${idBase}-moneda`}
          value={filtros.moneda}
          onChange={(e) => setFiltro("moneda")(e.target.value)}
          className={claseSelect}
        >
          {MONEDAS_VALORIZACION.map((moneda) => (
            <option key={moneda} value={moneda}>
              {moneda}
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
