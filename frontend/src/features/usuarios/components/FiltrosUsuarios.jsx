import { useId } from "react";
import { ROLES_USUARIO } from "../api/usuariosService";

const claseSelect =
  "h-9 rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "focus:outline-none focus:border-marca-foco focus:ring-1 focus:ring-marca-foco " +
  "cursor-pointer transition-[border-color,box-shadow] duration-120";

const claseEtiqueta = "text-xs font-medium leading-none text-texto-secundario";

export function FiltrosUsuarios({ filtros, setFiltro, limpiarFiltros }) {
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
          placeholder="Usuario, correo, nombre o apellido"
          className="h-9 w-full rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto outline-none placeholder:text-borde-fuerte focus:border-marca-foco focus:ring-1 focus:ring-marca-foco"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idBase}-rol`} className={claseEtiqueta}>
          Rol
        </label>
        <select
          id={`${idBase}-rol`}
          value={filtros.rol}
          onChange={(e) => setFiltro("rol")(e.target.value)}
          className={claseSelect}
        >
          <option value="">Todos</option>
          {ROLES_USUARIO.map((rol) => (
            <option key={rol.valor} value={rol.valor}>
              {rol.etiqueta}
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
