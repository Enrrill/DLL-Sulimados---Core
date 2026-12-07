/**
 * TablaValorizacion.jsx — Valorización del inventario (paginada).
 *
 * Columnas: local, material, cantidad disponible, costo promedio, valor total
 * y moneda. Los montos son strings de la API y se formatean con
 * `decimales.js`. El total del pie lo entrega el backend; mientras no lo
 * incluya en la respuesta se muestra únicamente `—` (sin cálculo local).
 */

import {
  cantidad,
  codigoItem,
  etiquetaLocalRegistro,
  monedaDe,
  monto,
  nombreItem,
} from "../utils/presentacion";
import { ContenedorTabla } from "../../../components/ContenedorTabla";
import { PaginacionSimple } from "../../../components/PaginacionSimple";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm align-top";

export function TablaValorizacion({
  filas = [],
  paginaInfo,
  setPagina,
  moneda = "USD",
  total = null,
  cargando = false,
  error = null,
  onReintentar,
}) {
  return (
    <ContenedorTabla
      cargando={cargando}
      error={error}
      vacio={filas.length === 0}
      mensajeCargando="Cargando valorización…"
      mensajeVacio="No hay filas de valorización para los filtros aplicados."
      onReintentar={onReintentar}
    >
      <div className="overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-borde">
                <th className={th}>Local</th>
                <th className={th}>Material</th>
                <th className={`${th} text-right`}>Disponible</th>
                <th className={`${th} text-right`}>Costo promedio</th>
                <th className={`${th} text-right`}>Valor total</th>
                <th className={th}>Moneda</th>
              </tr>
            </thead>

            <tbody>
              {filas.map((fila, indice) => {
                const codigo = codigoItem(fila);
                const nombre =
                  nombreItem(fila) ||
                  (typeof fila?.material === "string" ? fila.material : "");

                return (
                  <tr
                    key={fila.id ?? `${codigo || "valor"}-${indice}`}
                    className="border-t border-borde align-top transition-colors duration-100 hover:bg-fondo"
                  >
                    <td className={`${td} whitespace-nowrap text-texto-secundario`}>
                      {etiquetaLocalRegistro(fila, "local", { global: "Global" })}
                    </td>

                    <td className={`${td} max-w-[320px]`}>
                      <p className="font-medium text-texto">{codigo || "—"}</p>
                      <p className="mt-0.5 text-xs leading-4 text-texto-secundario">
                        {nombre || "—"}
                      </p>
                    </td>

                    <td className={`${td} text-right tabular-nums`}>
                      {cantidad(fila.cantidad_disponible)}
                    </td>

                    <td className={`${td} text-right tabular-nums text-texto-secundario`}>
                      {monto(fila.costo_promedio)}
                    </td>

                    <td className={`${td} text-right font-semibold tabular-nums`}>
                      {monto(fila.valor_total)}
                    </td>

                    <td className={`${td} whitespace-nowrap text-texto-secundario`}>
                      {monedaDe(fila, moneda)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borde bg-superficie-suave px-5 py-3">
          <p className="text-sm font-medium text-texto">
            Total de la página ({moneda})
          </p>
          <p className="text-base font-semibold tabular-nums text-texto">
            {total === null || total === undefined || total === "" ? (
              "—"
            ) : (
              <>
                {monto(total)}{" "}
                <span className="text-sm font-medium text-texto-secundario">
                  {moneda}
                </span>
              </>
            )}
          </p>
        </div>

        <PaginacionSimple
          pagina={paginaInfo?.pagina ?? 1}
          totalPaginas={paginaInfo?.totalPaginas ?? 1}
          setPagina={setPagina}
          total={paginaInfo?.count ?? 0}
          etiquetaTotal={`${paginaInfo?.count ?? 0} fila(s)`}
        />
      </div>
    </ContenedorTabla>
  );
}
