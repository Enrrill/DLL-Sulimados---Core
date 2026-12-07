/**
 * TablaStock.jsx — Saldo de stock por ítem y local.
 *
 * Columnas: ítem (código + nombre), tipo, local, disponible y reservado.
 * Las cantidades llegan como strings decimales y se formatean sin pasarlas
 * por `Number()`.
 */

import { formatearCantidad } from "../../../utils/decimales";
import { ContenedorTabla } from "../../../components/ContenedorTabla";
import { PaginacionSimple } from "../../../components/PaginacionSimple";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm align-top";

const ETIQUETA_TIPO = {
  material: "Materia prima",
  producto: "Producto",
};

function BadgeTipo({ tipo }) {
  return (
    <span className="inline-flex rounded-campo bg-chip px-2 py-0.5 text-xs font-medium text-texto-secundario">
      {ETIQUETA_TIPO[tipo] ?? tipo ?? "—"}
    </span>
  );
}

export function TablaStock({
  filas = [],
  paginaInfo,
  setPagina,
  cargando = false,
  error = null,
  onReintentar,
}) {
  return (
    <ContenedorTabla
      cargando={cargando}
      error={error}
      vacio={filas.length === 0}
      mensajeCargando="Cargando stock…"
      mensajeVacio="No se encontró stock con los filtros aplicados."
      onReintentar={onReintentar}
    >
      <div className="overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-borde">
                <th className={th}>Ítem</th>
                <th className={th}>Tipo</th>
                <th className={th}>Local</th>
                <th className={`${th} text-right`}>Disponible</th>
                <th className={`${th} text-right`}>Reservado</th>
              </tr>
            </thead>

            <tbody>
              {filas.map((fila) => (
                <tr
                  key={fila.id}
                  className="border-t border-borde transition-colors duration-100 hover:bg-fondo"
                >
                  <td className={td}>
                    <p className="font-medium text-texto">
                      {fila.item_codigo ?? "—"}
                    </p>
                    <p className="mt-0.5 text-xs leading-4 text-texto-secundario">
                      {fila.item_nombre ?? "—"}
                    </p>
                  </td>

                  <td className={td}>
                    <BadgeTipo tipo={fila.tipo_item} />
                  </td>

                  <td className={`${td} text-texto-secundario`}>
                    {fila.local_codigo ?? `Local ${fila.local ?? "—"}`}
                  </td>

                  <td className={`${td} text-right tabular-nums`}>
                    {formatearCantidad(fila.cantidad_disponible)}
                  </td>

                  <td className={`${td} text-right tabular-nums`}>
                    {formatearCantidad(fila.cantidad_reservada)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginacionSimple
          pagina={paginaInfo?.pagina ?? 1}
          totalPaginas={paginaInfo?.totalPaginas ?? 1}
          setPagina={setPagina}
          total={paginaInfo?.count ?? filas.length}
          etiquetaTotal={`${paginaInfo?.count ?? filas.length} registro(s)`}
        />
      </div>
    </ContenedorTabla>
  );
}
