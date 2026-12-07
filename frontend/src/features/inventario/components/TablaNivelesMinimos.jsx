/**
 * TablaNivelesMinimos.jsx — Listado paginado de niveles mínimos.
 *
 * Columnas: ítem (`item`), local y `cantidad_minima_alerta`. Las acciones de
 * edición/baja solo se muestran a `admin`/`gerente`.
 */

import {
  cantidad,
  etiquetaLocalRegistro,
  nombreItem,
} from "../utils/presentacion";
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

/** Umbral mínimo que expone el backend. */
function stockMinimo(nivel) {
  return nivel?.cantidad_minima_alerta ?? null;
}

export function TablaNivelesMinimos({
  niveles = [],
  paginaInfo,
  setPagina,
  cargando = false,
  error = null,
  onReintentar,
  puedeGestionar = false,
  onEditar,
  onEliminar,
}) {
  return (
    <ContenedorTabla
      cargando={cargando}
      error={error}
      vacio={niveles.length === 0}
      mensajeCargando="Cargando niveles mínimos…"
      mensajeVacio="No se encontraron niveles mínimos con los filtros aplicados."
      onReintentar={onReintentar}
    >
      <div className="overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-borde">
                <th className={th}>Ítem</th>
                <th className={th}>Local</th>
                <th className={`${th} text-right`}>Cantidad mínima</th>
                {puedeGestionar && (
                  <th className={`${th} text-center`}>Acciones</th>
                )}
              </tr>
            </thead>

            <tbody>
              {niveles.map((nivel) => {
                const nombre = nombreItem(nivel);

                return (
                  <tr
                    key={nivel.id}
                    className="border-t border-borde align-top transition-colors duration-100 hover:bg-fondo"
                  >
                    <td className={td}>
                      <p className="max-w-[320px] font-medium text-texto">
                        {nombre || "—"}
                      </p>
                    </td>

                    <td className={`${td} whitespace-nowrap text-texto-secundario`}>
                      {etiquetaLocalRegistro(nivel, "local")}
                    </td>

                    <td className={`${td} text-right font-medium tabular-nums`}>
                      {cantidad(stockMinimo(nivel))}
                    </td>

                    {puedeGestionar && (
                      <td className={td}>
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditar?.(nivel)}
                            className={botonAccion}
                            title="Editar nivel mínimo"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => onEliminar?.(nivel)}
                            className={botonPeligro}
                            title="Eliminar nivel mínimo"
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    )}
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
          etiquetaTotal={`${paginaInfo?.count ?? 0} nivel(es) mínimo(s)`}
        />
      </div>
    </ContenedorTabla>
  );
}
