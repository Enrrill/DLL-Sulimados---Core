/**
 * TablaGuias.jsx — Listado paginado de guías de transferencia.
 *
 * Columnas: código, ruta origen → destino, estado, fecha de creación,
 * cantidad de líneas activas y motivo de rechazo (si aplica). Las acciones se
 * habilitan por estado y por permiso RBAC.
 */

import { localesInvolucrados } from "../utils/presentacion";
import {
  cantidadLineas,
  codigoGuia,
  estadoGuia,
  fechaCreacionGuia,
  guiaDespachable,
  guiaEditable,
  guiaRechazable,
  guiaRecibible,
  motivoRechazoGuia,
} from "../utils/guias";
import { BadgeEstadoGuia } from "./BadgeEstadoGuia";
import { ContenedorTabla } from "../../../components/ContenedorTabla";
import { PaginacionSimple } from "../../../components/PaginacionSimple";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm align-top";

const botonAccion =
  "h-7 cursor-pointer rounded-campo border border-borde-fuerte bg-superficie px-2 text-xs font-medium text-texto " +
  "transition-colors duration-120 hover:bg-fondo focus-visible:outline-marca";

const botonPeligro =
  "h-7 cursor-pointer rounded-campo border border-peligro/40 bg-peligro-fondo px-2 text-xs font-medium text-peligro " +
  "transition-colors duration-120 hover:bg-peligro/10 focus-visible:outline-peligro";

export function TablaGuias({
  guias = [],
  paginaInfo,
  setPagina,
  cargando = false,
  error = null,
  onReintentar,
  puedeEditar = false,
  puedeDespachar = false,
  puedeRecibir = false,
  puedeRechazar = false,
  onDetalle,
  onEditar,
  onDespachar,
  onRecibir,
  onRechazar,
}) {
  return (
    <ContenedorTabla
      cargando={cargando}
      error={error}
      vacio={guias.length === 0}
      mensajeCargando="Cargando guías de transferencia…"
      mensajeVacio="No se encontraron guías de transferencia con los filtros aplicados."
      onReintentar={onReintentar}
    >
      <div className="overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-borde">
                <th className={th}>Guía</th>
                <th className={th}>Ruta</th>
                <th className={th}>Estado</th>
                <th className={th}>Creada</th>
                <th className={`${th} text-center`}>Líneas</th>
                <th className={th}>Motivo de rechazo</th>
                <th className={`${th} text-center`}>Acciones</th>
              </tr>
            </thead>

            <tbody>
              {guias.map((guia) => {
                const estado = estadoGuia(guia);

                return (
                  <tr
                    key={guia.id}
                    className="border-t border-borde align-top transition-colors duration-100 hover:bg-fondo"
                  >
                    <td className={`${td} whitespace-nowrap font-medium text-texto`}>
                      {codigoGuia(guia)}
                    </td>

                    <td className={`${td} max-w-[280px] text-texto-secundario`}>
                      {localesInvolucrados(guia)}
                    </td>

                    <td className={`${td} whitespace-nowrap`}>
                      <BadgeEstadoGuia guia={guia} />
                    </td>

                    <td className={`${td} whitespace-nowrap tabular-nums text-texto-secundario`}>
                      {fechaCreacionGuia(guia)}
                    </td>

                    <td className={`${td} text-center tabular-nums text-texto-secundario`}>
                      {cantidadLineas(guia)}
                    </td>

                    <td className={`${td} max-w-[220px] text-texto-secundario`}>
                      {estado === "RECHAZADA"
                        ? motivoRechazoGuia(guia) || "Sin motivo registrado"
                        : "—"}
                    </td>

                    <td className={td}>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onDetalle?.(guia)}
                          className={botonAccion}
                          title="Ver detalle de la guía"
                        >
                          Ver
                        </button>

                        {puedeEditar && guiaEditable(guia) && (
                          <button
                            type="button"
                            onClick={() => onEditar?.(guia)}
                            className={botonAccion}
                            title="Editar guía en borrador"
                          >
                            Editar
                          </button>
                        )}

                        {puedeDespachar && guiaDespachable(guia) && (
                          <button
                            type="button"
                            onClick={() => onDespachar?.(guia)}
                            className={botonAccion}
                            title="Despachar guía (descuenta stock en origen)"
                          >
                            Despachar
                          </button>
                        )}

                        {puedeRecibir && guiaRecibible(guia) && (
                          <button
                            type="button"
                            onClick={() => onRecibir?.(guia)}
                            className={botonAccion}
                            title="Registrar recepción de la guía"
                          >
                            Recibir
                          </button>
                        )}

                        {puedeRechazar && guiaRechazable(guia) && (
                          <button
                            type="button"
                            onClick={() => onRechazar?.(guia)}
                            className={botonPeligro}
                            title="Rechazar la guía"
                          >
                            Rechazar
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
          etiquetaTotal={`${paginaInfo?.count ?? 0} guía(s)`}
        />
      </div>
    </ContenedorTabla>
  );
}
