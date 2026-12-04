/**
 * FiltrosGuias.jsx — Filtros del listado de guías de transferencia.
 *
 * `estado` (`BORRADOR` | `EN_TRANSITO` | `RECIBIDA` | `RECHAZADA`),
 * `local_origen`, `local_destino` y rango de fechas (`fecha_desde` /
 * `fecha_hasta`, ISO `YYYY-MM-DD`).
 */

import { useId } from "react";
import { TextField } from "../../../components/TextField";
import { ESTADOS_GUIA_OPCIONES } from "../utils/guias";

const claseSelect =
  "h-9 min-w-[150px] rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "transition-[border-color,box-shadow] duration-120 focus:outline-none " +
  "focus:border-marca-foco focus:ring-1 focus:ring-marca-foco cursor-pointer";

const claseEtiqueta = "text-xs font-medium leading-none text-texto-secundario";

export function FiltrosGuias({
  filtros,
  setFiltro,
  limpiarFiltros,
  opcionesLocal = [],
}) {
  const idBase = useId();
  const hayFiltros = Object.values(filtros).some(Boolean);

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-tarjeta border border-borde bg-superficie px-5 py-4 shadow-tarjeta">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idBase}-estado`} className={claseEtiqueta}>
          Estado
        </label>
        <select
          id={`${idBase}-estado`}
          value={filtros.estado}
          onChange={(e) => setFiltro("estado")(e.target.value)}
          className={claseSelect}
        >
          <option value="">Todos</option>
          {ESTADOS_GUIA_OPCIONES.map((estado) => (
            <option key={estado.valor} value={estado.valor}>
              {estado.etiqueta}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idBase}-origen`} className={claseEtiqueta}>
          Local origen
        </label>
        <select
          id={`${idBase}-origen`}
          value={filtros.local_origen}
          onChange={(e) => setFiltro("local_origen")(e.target.value)}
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

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idBase}-destino`} className={claseEtiqueta}>
          Local destino
        </label>
        <select
          id={`${idBase}-destino`}
          value={filtros.local_destino}
          onChange={(e) => setFiltro("local_destino")(e.target.value)}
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

      <div className="w-[150px]">
        <TextField
          label="Desde"
          type="date"
          value={filtros.fecha_desde}
          onChange={(e) => setFiltro("fecha_desde")(e.target.value)}
        />
      </div>

      <div className="w-[150px]">
        <TextField
          label="Hasta"
          type="date"
          value={filtros.fecha_hasta}
          onChange={(e) => setFiltro("fecha_hasta")(e.target.value)}
        />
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
