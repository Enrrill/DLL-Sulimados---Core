import { ContenedorTabla } from "../../../components/ContenedorTabla";
import { PaginacionSimple } from "../../../components/PaginacionSimple";
import { etiquetaRol } from "../api/usuariosService";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm align-top";

const botonAccion =
  "h-7 cursor-pointer rounded-campo border border-borde-fuerte bg-superficie px-2 text-xs font-medium text-texto " +
  "transition-colors duration-120 hover:bg-fondo focus-visible:outline-marca";

const botonPeligro =
  "h-7 cursor-pointer rounded-campo border border-peligro/40 bg-peligro-fondo px-2 text-xs font-medium text-peligro " +
  "transition-colors duration-120 hover:bg-peligro/10 focus-visible:outline-peligro disabled:cursor-default disabled:opacity-40";

function etiquetaLocal(usuario) {
  if (usuario.local_info) {
    return [usuario.local_info.codigo, usuario.local_info.nombre].filter(Boolean).join(" - ");
  }
  return usuario.local ? `Local ${usuario.local}` : "—";
}

export function TablaUsuarios({
  usuarios,
  paginaInfo,
  setPagina,
  cargando,
  error,
  onReintentar,
  usuarioActualId,
  onEditar,
  onDesactivar,
  onReactivar,
  onRestablecer,
}) {
  return (
    <ContenedorTabla
      cargando={cargando}
      error={error}
      vacio={usuarios.length === 0}
      mensajeCargando="Cargando usuarios…"
      mensajeVacio="No se encontraron usuarios con los filtros aplicados."
      onReintentar={onReintentar}
    >
      <div className="overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-borde">
                <th className={th}>Usuario</th>
                <th className={th}>Nombre</th>
                <th className={th}>Rol</th>
                <th className={th}>Local</th>
                <th className={th}>Alcance</th>
                <th className={th}>Estado</th>
                <th className={`${th} text-center`}>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {usuarios.map((usuario) => {
                const esActual = usuario.id === usuarioActualId;
                const global = usuario.rol === "admin" || usuario.es_global;

                return (
                  <tr
                    key={usuario.id}
                    className="border-t border-borde align-top transition-colors duration-100 hover:bg-fondo"
                  >
                    <td className={td}>
                      <p className="font-medium text-texto">{usuario.nombre_usuario}</p>
                      <p className="text-xs text-texto-secundario">{usuario.correo}</p>
                    </td>
                    <td className={td}>
                      {[usuario.nombre, usuario.apellido].filter(Boolean).join(" ") || "—"}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>{etiquetaRol(usuario.rol)}</td>
                    <td className={`${td} whitespace-nowrap text-texto-secundario`}>
                      {etiquetaLocal(usuario)}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          global
                            ? "bg-marca-fondo text-marca"
                            : "bg-chip text-texto-secundario"
                        }`}
                      >
                        {global ? "Global" : "Local"}
                      </span>
                    </td>
                    <td className={`${td} whitespace-nowrap`}>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          usuario.activo
                            ? "bg-exito-fondo text-exito"
                            : "bg-chip text-texto-secundario"
                        }`}
                      >
                        {usuario.activo ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td className={td}>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditar(usuario)}
                          className={botonAccion}
                          title="Editar usuario"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => onRestablecer(usuario)}
                          className={botonAccion}
                          title="Restablecer contraseña"
                        >
                          Contraseña
                        </button>
                        {usuario.activo ? (
                          <button
                            type="button"
                            onClick={() => onDesactivar(usuario)}
                            disabled={esActual}
                            className={botonPeligro}
                            title={
                              esActual
                                ? "No puedes desactivar tu propio usuario"
                                : "Desactivar usuario"
                            }
                          >
                            Desactivar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onReactivar(usuario)}
                            className={botonAccion}
                            title="Reactivar usuario"
                          >
                            Reactivar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <PaginacionSimple
          pagina={paginaInfo?.pagina ?? 1}
          totalPaginas={paginaInfo?.totalPaginas ?? 1}
          setPagina={setPagina}
          total={paginaInfo?.count ?? 0}
          etiquetaTotal={`${paginaInfo?.count ?? 0} usuario(s)`}
        />
      </div>
    </ContenedorTabla>
  );
}
