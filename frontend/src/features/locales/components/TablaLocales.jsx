import { ContenedorTabla } from "../../../components/ContenedorTabla";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm align-top";

const botonAccion =
  "h-7 cursor-pointer rounded-campo border border-borde-fuerte bg-superficie px-2 text-xs font-medium text-texto " +
  "transition-colors duration-120 hover:bg-fondo focus-visible:outline-marca";

const botonPeligro =
  "h-7 cursor-pointer rounded-campo border border-peligro/40 bg-peligro-fondo px-2 text-xs font-medium text-peligro " +
  "transition-colors duration-120 hover:bg-peligro/10 focus-visible:outline-peligro";

export function TablaLocales({
  locales,
  cargando,
  error,
  onReintentar,
  onEditar,
  onDesactivar,
  onReactivar,
}) {
  return (
    <ContenedorTabla
      cargando={cargando}
      error={error}
      vacio={locales.length === 0}
      mensajeCargando="Cargando locales…"
      mensajeVacio="No se encontraron locales con los filtros aplicados."
      onReintentar={onReintentar}
    >
      <div className="overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-borde">
                <th className={th}>Código</th>
                <th className={th}>Nombre</th>
                <th className={th}>Contacto</th>
                <th className={th}>Estado</th>
                <th className={`${th} text-center`}>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {locales.map((local) => (
                <tr
                  key={local.id}
                  className="border-t border-borde align-top transition-colors duration-100 hover:bg-fondo"
                >
                  <td className={`${td} font-medium text-texto`}>{local.codigo}</td>
                  <td className={td}>
                    <p className="font-medium text-texto">{local.nombre}</p>
                    <p className="text-xs text-texto-secundario">{local.direccion || "Sin dirección"}</p>
                  </td>
                  <td className={`${td} text-texto-secundario`}>
                    <p>{local.telefono || "—"}</p>
                    <p className="text-xs">{local.persona_contacto || "Sin contacto"}</p>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        local.activo
                          ? "bg-exito-fondo text-exito"
                          : "bg-chip text-texto-secundario"
                      }`}
                    >
                      {local.activo ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className={td}>
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditar(local)}
                        className={botonAccion}
                        title="Editar local"
                      >
                        Editar
                      </button>
                      {local.activo ? (
                        <button
                          type="button"
                          onClick={() => onDesactivar(local)}
                          className={botonPeligro}
                          title="Desactivar local"
                        >
                          Desactivar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onReactivar(local)}
                          className={botonAccion}
                          title="Reactivar local"
                        >
                          Reactivar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ContenedorTabla>
  );
}
