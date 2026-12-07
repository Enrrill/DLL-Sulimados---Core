/**
 * TablaConsolidado.jsx — Stock consolidado por ítem y sucursal.
 *
 * Tolera dos formas de respuesta:
 *   1. Fila agregada: `cantidad_total` + `cantidad_reservada_total`.
 *   2. Fila por sucursal: `local` + `cantidad_disponible` + `cantidad_reservada`.
 *
 * Los totales se calculan con `decimales.js` (BigInt escalado), nunca con
 * `Number()`.
 */

import { restarDecimales, sumarDecimales } from "../../../utils/decimales";
import {
  cantidad,
  codigoItem,
  etiquetaLocalRegistro,
  nombreItem,
  texto,
  tipoItem,
} from "../utils/presentacion";
import { ContenedorTabla } from "../../../components/ContenedorTabla";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm align-top";

/** Desglose disponible / reservado / total de una fila. */
function desglose(fila) {
  let total = fila?.cantidad_total ?? null;
  let reservado =
    fila?.cantidad_reservada_total ?? fila?.cantidad_reservada ?? null;
  let disponible = fila?.cantidad_disponible ?? null;

  if (total == null && disponible != null && reservado != null) {
    total = sumarDecimales([disponible, reservado], 4);
  }
  if (reservado == null && total != null && disponible != null) {
    reservado = restarDecimales(total, disponible, 4);
  }
  if (disponible == null && total != null && reservado != null) {
    disponible = restarDecimales(total, reservado, 4);
  }

  return { total, reservado, disponible };
}

/** Etiqueta de la sucursal o "Consolidado" en filas agregadas. */
function sucursal(fila) {
  if (fila?.local === null) return "Consolidado";
  const etiqueta = etiquetaLocalRegistro(fila, "local");
  return etiqueta === "—" ? "Consolidado" : etiqueta;
}

export function TablaConsolidado({
  filas = [],
  cargando = false,
  error = null,
  onReintentar,
}) {
  return (
    <ContenedorTabla
      cargando={cargando}
      error={error}
      vacio={filas.length === 0}
      mensajeCargando="Cargando stock consolidado…"
      mensajeVacio="No hay existencias consolidadas para los filtros aplicados."
      onReintentar={onReintentar}
    >
      <div className="overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-borde">
                <th className={th}>Tipo</th>
                <th className={th}>Ítem</th>
                <th className={th}>Sucursal</th>
                <th className={`${th} text-right`}>Disponible</th>
                <th className={`${th} text-right`}>Reservado</th>
                <th className={`${th} text-right`}>Total</th>
              </tr>
            </thead>

            <tbody>
              {filas.map((fila, indice) => {
                const { total, reservado, disponible } = desglose(fila);
                const codigo = codigoItem(fila);
                const nombre = nombreItem(fila);

                return (
                  <tr
                    key={fila.id ?? `${codigo || "consolidado"}-${indice}`}
                    className="border-t border-borde align-top transition-colors duration-100 hover:bg-fondo"
                  >
                    <td className={`${td} whitespace-nowrap text-texto-secundario`}>
                      {tipoItem(fila) || texto(fila?.tipo)}
                    </td>

                    <td className={`${td} max-w-[320px]`}>
                      <p className="font-medium text-texto">{codigo || "—"}</p>
                      <p className="mt-0.5 text-xs leading-4 text-texto-secundario">
                        {nombre || "—"}
                      </p>
                    </td>

                    <td className={`${td} whitespace-nowrap text-texto-secundario`}>
                      {sucursal(fila)}
                    </td>

                    <td className={`${td} text-right font-medium tabular-nums`}>
                      {cantidad(disponible)}
                    </td>

                    <td className={`${td} text-right tabular-nums text-texto-secundario`}>
                      {cantidad(reservado)}
                    </td>

                    <td className={`${td} text-right font-semibold tabular-nums`}>
                      {cantidad(total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="border-t border-borde px-5 py-3 text-sm text-texto-secundario">
          {filas.length} fila(s) de stock consolidado
        </div>
      </div>
    </ContenedorTabla>
  );
}
