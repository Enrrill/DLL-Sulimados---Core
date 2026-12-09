import { useId } from "react";
import { CARGOS_TRABAJADOR } from "../api/rrhhService";

const claseSelect =
  "h-9 rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "focus:outline-none focus:border-marca-foco focus:ring-1 focus:ring-marca-foco " +
  "cursor-pointer transition-[border-color,box-shadow] duration-120";

const claseEtiqueta = "text-xs font-medium leading-none text-texto-secundario";

export function FiltrosTrabajadores({ filtros, setFiltro, limpiarFiltros }) {
  const idBase = useId();

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 rounded-tarjeta border border-borde bg-superficie px-5 py-4 shadow-tarjeta">
      <div className="flex min-w-[220px] flex-1 flex-col gap-1.5">
        <label htmlFor={`${idBase}-buscar`} className={claseEtiqueta}>
          Buscar
        </label>
        <input
          id={`${idBase}-buscar`}
          type="search"
          value={filtros.search}
          onChange={(e) => setFiltro("search")(e.target.value)}
          placeholder="Nombre, correo o teléfono"
          className="h-9 w-full rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto outline-none placeholder:text-borde-fuerte focus:border-marca-foco focus:ring-1 focus:ring-marca-foco"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idBase}-cargo`} className={claseEtiqueta}>
          Cargo
        </label>
        <select
          id={`${idBase}-cargo`}
          value={filtros.cargo}
          onChange={(e) => setFiltro("cargo")(e.target.value)}
          className={claseSelect}
        >
          <option value="">Todos</option>
          {CARGOS_TRABAJADOR.map((cargo) => (
            <option key={cargo.valor} value={cargo.valor}>
              {cargo.etiqueta}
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
          value={filtros.activo}
          onChange={(e) => setFiltro("activo")(e.target.value)}
          className={claseSelect}
        >
          <option value="">Todos</option>
          <option value="true">Activos</option>
          <option value="false">Inactivos</option>
        </select>
      </div>

      <button
        type="button"
        onClick={limpiarFiltros}
        className="h-9 cursor-pointer rounded-campo border border-borde-fuerte bg-superficie px-4 text-sm font-medium transition-colors duration-120 hover:bg-fondo focus-visible:outline-marca"
      >
        Limpiar
      </button>
    </div>
  );
}
