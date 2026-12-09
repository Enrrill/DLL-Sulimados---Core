import { ContenedorTabla } from "../../../components/ContenedorTabla";
import { PaginacionSimple } from "../../../components/PaginacionSimple";
import { fechaCorta } from "../../../utils/formato";
import { etiquetaCargo } from "../api/rrhhService";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm align-top";

const botonAccion =
  "h-7 cursor-pointer rounded-campo border border-borde-fuerte bg-superficie px-2 text-xs font-medium text-texto " +
  "transition-colors duration-120 hover:bg-fondo focus-visible:outline-marca";

const botonPeligro =
  "h-7 cursor-pointer rounded-campo border border-peligro/40 bg-peligro-fondo px-2 text-xs font-medium text-peligro " +
  "transition-colors duration-120 hover:bg-peligro/10 focus-visible:outline-peligro";

function etiquetaLocal(local) {
  if (!local) return "—";
  return [local.codigo, local.nombre].filter(Boolean).join(" - ");
}

export function TablaTrabajadores({
  trabajadores,
  paginaInfo,
  setPagina,
  cargando,
  error,
  onReintentar,
  onEditar,
  onAsignaciones,
  onDesactivar,
  onReactivar,
}) {
  return (
    <ContenedorTabla
      cargando={cargando}
      error={error}
      vacio={trabajadores.length === 0}
      mensajeCargando="Cargando trabajadores…"
      mensajeVacio="No se encontraron trabajadores con los filtros aplicados."
      onReintentar={onReintentar}
    >
      <div className="overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-borde">
                <th className={th}>Trabajador</th>
                <th className={th}>Cargo</th>
                <th className={th}>Contacto</th>
                <th className={th}>Usuario</th>
                <th className={th}>Locales</th>
                <th className={th}>Estado</th>
                <th className={`${th} text-center`}>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {trabajadores.map((trabajador) => {
                const activas = (trabajador.asignaciones ?? []).filter(
                  (asignacion) => asignacion.activo
                );

                return (
                  <tr
                    key={trabajador.id}
                    className="border-t border-borde align-top transition-colors duration-100 hover:bg-fondo"
                  >
                    <td className={td}>
                      <p className="font-medium text-texto">{trabajador.nombre_completo}</p>
                      <p className="text-xs text-texto-secundario">
                        Ingreso: {fechaCorta(trabajador.fecha_ingreso)}
                      </p>
                    </td>
                    <td className={`${td} whitespace-nowrap`}>
                      {trabajador.cargo_display ?? etiquetaCargo(trabajador.cargo)}
                    </td>
                    <td className={`${td} text-texto-secundario`}>
                      <p>{trabajador.telefono || "—"}</p>
                      <p className="text-xs">{trabajador.correo || "Sin correo"}</p>
                    </td>
                    <td className={`${td} text-texto-secundario`}>
                      {trabajador.usuario_info?.nombre_usuario ?? "—"}
                    </td>
                    <td className={td}>
                      {activas.length === 0 ? (
                        <span className="text-texto-secundario">Sin locales</span>
                      ) : (
                        <div className="flex max-w-[260px] flex-wrap gap-1">
                          {activas.map((asignacion) => (
                            <span
                              key={asignacion.id}
                              className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                asignacion.es_principal
                                  ? "bg-marca-fondo text-marca"
                                  : "bg-chip text-texto-secundario"
                              }`}
                              title={asignacion.es_principal ? "Local principal" : "Local asignado"}
                            >
                              {etiquetaLocal(asignacion.local_info)}
                              {asignacion.es_principal ? " · principal" : ""}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          trabajador.activo
                            ? "bg-exito-fondo text-exito"
                            : "bg-chip text-texto-secundario"
                        }`}
                      >
                        {trabajador.activo ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td className={td}>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditar(trabajador)}
                          className={botonAccion}
                          title="Editar trabajador"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => onAsignaciones(trabajador)}
                          className={botonAccion}
                          title="Gestionar locales"
                        >
                          Locales
                        </button>
                        {trabajador.activo ? (
                          <button
                            type="button"
                            onClick={() => onDesactivar(trabajador)}
                            className={botonPeligro}
                            title="Desactivar trabajador"
                          >
                            Desactivar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onReactivar(trabajador)}
                            className={botonAccion}
                            title="Reactivar trabajador"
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
          etiquetaTotal={`${paginaInfo?.count ?? 0} trabajador(es)`}
        />
      </div>
    </ContenedorTabla>
  );
}
