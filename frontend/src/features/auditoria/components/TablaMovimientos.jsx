/**
 * TablaMovimientos.jsx — Auditoría de movimientos de stock (solo lectura).
 *
 * Columnas: fecha, tipo, ítem/lote, locales involucrados, cantidad,
 * referencia y usuario. Cuando el registro histórico no tiene ítem se muestra
 * "Sin ítem (histórico)".
 */

import {
  cantidad,
  etiquetaItem,
  fechaHora,
  fechaMovimiento,
  localesInvolucrados,
  nombreUsuario,
  numeroLote,
  texto,
  tipoMovimiento,
} from "../../inventario/utils/presentacion";
import { ContenedorTabla } from "../../../components/ContenedorTabla";
import { PaginacionSimple } from "../../../components/PaginacionSimple";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm align-top";

const ESTILO_TIPO = {
  ENTRADA: "bg-exito-fondo text-exito",
  SALIDA: "bg-peligro-fondo text-peligro",
  TRANSFERENCIA: "bg-info-fondo text-info",
};

export function TablaMovimientos({
  movimientos = [],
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
      vacio={movimientos.length === 0}
      mensajeCargando="Cargando movimientos de stock…"
      mensajeVacio="No se encontraron movimientos con los filtros aplicados."
      onReintentar={onReintentar}
    >
      <div className="overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-borde">
                <th className={th}>Fecha</th>
                <th className={th}>Tipo</th>
                <th className={th}>Ítem / lote</th>
                <th className={th}>Locales</th>
                <th className={`${th} text-right`}>Cantidad</th>
                <th className={th}>Referencia</th>
                <th className={th}>Usuario</th>
              </tr>
            </thead>

            <tbody>
              {movimientos.map((movimiento, indice) => {
                const tipo = tipoMovimiento(movimiento);

                return (
                  <tr
                    key={movimiento.id ?? `movimiento-${indice}`}
                    className="border-t border-borde align-top transition-colors duration-100 hover:bg-fondo"
                  >
                    <td className={`${td} whitespace-nowrap tabular-nums text-texto-secundario`}>
                      {fechaHora(fechaMovimiento(movimiento))}
                    </td>

                    <td className={`${td} whitespace-nowrap`}>
                      <span
                        className={`inline-flex rounded-campo px-2 py-0.5 text-xs font-semibold ${
                          ESTILO_TIPO[tipo] ?? "bg-chip text-texto-secundario"
                        }`}
                      >
                        {tipo || "—"}
                      </span>
                    </td>

                    <td className={`${td} max-w-[280px]`}>
                      <p className="font-medium text-texto">
                        {etiquetaItem(movimiento, { historico: true })}
                      </p>
                      <p className="mt-0.5 text-xs text-texto-secundario">
                        Lote: {numeroLote(movimiento)}
                      </p>
                    </td>

                    <td className={`${td} max-w-[240px] text-texto-secundario`}>
                      {localesInvolucrados(movimiento)}
                    </td>

                    <td className={`${td} text-right font-medium tabular-nums`}>
                      {cantidad(movimiento.cantidad)}
                    </td>

                    <td className={`${td} max-w-[220px] text-texto-secundario`}>
                      {texto(movimiento.referencia)}
                    </td>

                    <td className={`${td} max-w-[200px] text-texto-secundario`}>
                      {nombreUsuario(movimiento)}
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
          etiquetaTotal={`${paginaInfo?.count ?? 0} movimiento(s)`}
        />
      </div>
    </ContenedorTabla>
  );
}
