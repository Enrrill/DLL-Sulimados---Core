/**
 * FiltrosLotes.jsx — Filtros del listado de lotes.
 *
 * `local`, `material`, `estado` y `vencimiento` (`vencido` | `vigente` |
 * `sin_fecha`). Los selectores se alimentan de la API de catálogo y de la
 * resolución de locales; no se infiere alcance local.
 */

import { useId } from "react";
import { ESTADOS_LOTE, ESTADO_LOTE_DESPERDICIO } from "../api/inventarioService";

const claseSelect =
  "h-9 min-w-[150px] rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "transition-[border-color,box-shadow] duration-120 focus:outline-none " +
  "focus:border-marca-foco focus:ring-1 focus:ring-marca-foco cursor-pointer";

const claseEtiqueta = "text-xs font-medium leading-none text-texto-secundario";

const ESTADOS_FILTRO = [...ESTADOS_LOTE, ESTADO_LOTE_DESPERDICIO];

const VENCIMIENTOS = [
  { valor: "vencido", etiqueta: "Vencidos" },
  { valor: "vigente", etiqueta: "Vigentes" },
  { valor: "sin_fecha", etiqueta: "Sin fecha" },
];

export function FiltrosLotes({
  filtros,
  setFiltro,
  limpiarFiltros,
  opcionesLocal = [],
  opcionesMaterial = [],
}) {
  const idBase = useId();
  const hayFiltros = Object.values(filtros).some(Boolean);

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

      <div className="flex min-w-[220px] flex-1 flex-col gap-1.5">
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
          {ESTADOS_FILTRO.map((estado) => (
            <option key={estado} value={estado}>
              {estado}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idBase}-vencimiento`} className={claseEtiqueta}>
          Vencimiento
        </label>
        <select
          id={`${idBase}-vencimiento`}
          value={filtros.vencimiento}
          onChange={(e) => setFiltro("vencimiento")(e.target.value)}
          className={claseSelect}
        >
          <option value="">Todos</option>
          {VENCIMIENTOS.map((opcion) => (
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
