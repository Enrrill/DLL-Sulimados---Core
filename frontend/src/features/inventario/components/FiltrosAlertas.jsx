/**
 * FiltrosAlertas.jsx — Filtros del listado de alertas de stock.
 *
 * El local activo se elige en la barra superior global (`TopBar`); aquí solo
 * se filtra por severidad en memoria.
 */

import { useId } from "react";
import { OPCIONES_SEVERIDAD } from "../utils/alertas";

const claseSelect =
  "h-9 min-w-[150px] rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "transition-[border-color,box-shadow] duration-120 focus:outline-none " +
  "focus:border-marca-foco focus:ring-1 focus:ring-marca-foco cursor-pointer";

const claseEtiqueta = "text-xs font-medium leading-none text-texto-secundario";

export function FiltrosAlertas({
  filtros,
  setFiltro,
  limpiarFiltros,
}) {
  const idBase = useId();
  const hayFiltros = Boolean(filtros.severidad);

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-tarjeta border border-borde bg-superficie px-5 py-4 shadow-tarjeta">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idBase}-severidad`} className={claseEtiqueta}>
          Nivel de alerta
        </label>
        <select
          id={`${idBase}-severidad`}
          value={filtros.severidad}
          onChange={(e) => setFiltro("severidad")(e.target.value)}
          className={claseSelect}
        >
          <option value="">Todas</option>
          {OPCIONES_SEVERIDAD.map((opcion) => (
            <option key={opcion.valor} value={opcion.valor}>
              {opcion.etiqueta}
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
