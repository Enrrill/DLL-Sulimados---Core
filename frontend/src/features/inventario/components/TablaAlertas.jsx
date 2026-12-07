/**
 * TablaAlertas.jsx — Alertas de stock sin paginación.
 *
 * Columnas: severidad, alcance, local (null = Global), tipo de ítem, ítem,
 * disponible, mínimo y faltante. Cada fila enlaza a `/inventario/lotes`.
 */

import { Link } from "react-router-dom";
import {
  alcanceAlerta,
  faltanteAlerta,
  severidadAlerta,
} from "../utils/alertas";
import {
  cantidad,
  etiquetaItem,
  etiquetaLocalRegistro,
  tipoItem,
} from "../utils/presentacion";
import { BadgeSeveridadAlerta } from "./BadgeSeveridadAlerta";
import { ContenedorTabla } from "../../../components/ContenedorTabla";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm align-top";

export function TablaAlertas({
  alertas = [],
  cargando = false,
  error = null,
  onReintentar,
}) {
  return (
    <ContenedorTabla
      cargando={cargando}
      error={error}
      vacio={alertas.length === 0}
      mensajeCargando="Cargando alertas de stock…"
      mensajeVacio="No hay alertas de stock para los filtros aplicados."
      onReintentar={onReintentar}
    >
      <div className="overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-borde">
                <th className={th}>Severidad</th>
                <th className={th}>Alcance</th>
                <th className={th}>Local</th>
                <th className={th}>Tipo</th>
                <th className={th}>Ítem</th>
                <th className={`${th} text-right`}>Disponible</th>
                <th className={`${th} text-right`}>Mínimo</th>
                <th className={`${th} text-right`}>Faltante</th>
                <th className={`${th} text-center`}>Lotes</th>
              </tr>
            </thead>

            <tbody>
              {alertas.map((alerta, indice) => {
                const alcance = alcanceAlerta(alerta);

                return (
                  <tr
                    key={alerta.id ?? `${alerta.item_codigo ?? "alerta"}-${indice}`}
                    className="border-t border-borde align-top transition-colors duration-100 hover:bg-fondo"
                  >
                    <td className={td}>
                      <BadgeSeveridadAlerta severidad={severidadAlerta(alerta)} />
                    </td>

                    <td className={`${td} whitespace-nowrap`}>
                      <span
                        className={`inline-flex rounded-campo px-2 py-0.5 text-xs font-medium ${
                          alcance === "GLOBAL"
                            ? "bg-marca-fondo text-marca"
                            : "bg-chip text-texto-secundario"
                        }`}
                      >
                        {alcance}
                      </span>
                    </td>

                    <td className={`${td} whitespace-nowrap text-texto-secundario`}>
                      {etiquetaLocalRegistro(alerta, "local", { global: "Global" })}
                    </td>

                    <td className={`${td} whitespace-nowrap text-texto-secundario`}>
                      {tipoItem(alerta) || "—"}
                    </td>

                    <td className={`${td} max-w-[320px]`}>
                      {etiquetaItem(alerta)}
                    </td>

                    <td className={`${td} text-right font-medium tabular-nums`}>
                      {cantidad(alerta.cantidad_disponible)}
                    </td>

                    <td className={`${td} text-right tabular-nums text-texto-secundario`}>
                      {cantidad(alerta.cantidad_minima)}
                    </td>

                    <td className={`${td} text-right font-medium tabular-nums text-peligro`}>
                      {cantidad(faltanteAlerta(alerta))}
                    </td>

                    <td className={`${td} text-center`}>
                      <Link
                        to="/inventario/lotes"
                        className="text-sm font-medium text-marca hover:underline"
                        title="Ver lotes del inventario"
                      >
                        Ver lotes
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="border-t border-borde px-5 py-3 text-sm text-texto-secundario">
          {alertas.length} alerta(s) de stock
        </div>
      </div>
    </ContenedorTabla>
  );
}
