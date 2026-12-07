/**
 * FiltrosMovimientos.jsx — Filtros de la auditoría de movimientos.
 *
 * El backend solo admite `tipo`, `local` y el orden cronológico
 * (`creado_en` / `-creado_en`). Todos son de solo lectura.
 */

import { useId } from "react";
import { TIPOS_MOVIMIENTO } from "../../inventario/api/inventarioService";

const claseSelect =
  "h-9 min-w-[150px] rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "transition-[border-color,box-shadow] duration-120 focus:outline-none " +
  "focus:border-marca-foco focus:ring-1 focus:ring-marca-foco cursor-pointer";

const claseEtiqueta = "text-xs font-medium leading-none text-texto-secundario";

const ORDENES = [
  { valor: "-creado_en", etiqueta: "Más recientes primero" },
  { valor: "creado_en", etiqueta: "Más antiguos primero" },
];

export function FiltrosMovimientos({
  filtros,
  setFiltro,
  limpiarFiltros,
  opcionesLocal = [],
}) {
  const idBase = useId();
  const hayFiltros =
    Object.entries(filtros).some(
      ([campo, valor]) => campo !== "ordering" && Boolean(valor)
    ) || filtros.ordering !== "-creado_en";

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-tarjeta border border-borde bg-superficie px-5 py-4 shadow-tarjeta">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idBase}-tipo`} className={claseEtiqueta}>
          Tipo de movimiento
        </label>
        <select
          id={`${idBase}-tipo`}
          value={filtros.tipo}
          onChange={(e) => setFiltro("tipo")(e.target.value)}
          className={claseSelect}
        >
          <option value="">Todos</option>
          {TIPOS_MOVIMIENTO.map((tipo) => (
            <option key={tipo} value={tipo}>
              {tipo}
            </option>
          ))}
        </select>
      </div>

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

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idBase}-ordering`} className={claseEtiqueta}>
          Orden
        </label>
        <select
          id={`${idBase}-ordering`}
          value={filtros.ordering}
          onChange={(e) => setFiltro("ordering")(e.target.value)}
          className={claseSelect}
        >
          {ORDENES.map((orden) => (
            <option key={orden.valor} value={orden.valor}>
              {orden.etiqueta}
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
