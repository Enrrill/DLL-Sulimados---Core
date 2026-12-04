/**
 * ModalDetalleGuia.jsx — Detalle de una guía de transferencia.
 *
 * Muestra código, origen/destino, estado, fechas, usuario responsable,
 * observaciones, motivo de rechazo (si aplica) y las líneas transportadas con
 * cantidad enviada, cantidad recibida y estado de cada línea.
 */

import { Button } from "../../../components/Button";
import { etiquetaLocalRegistro, cantidad } from "../utils/presentacion";
import {
  ESTILOS_ESTADO_LINEA,
  cantidadRecibidaLinea,
  codigoGuia,
  estadoLinea,
  etiquetaLinea,
  fechaActualizacionGuia,
  fechaCreacionGuia,
  fechaDespachoGuia,
  fechaRecepcionGuia,
  lineasActivas,
  motivoRechazoGuia,
  observacionesGuia,
  tipoLinea,
  unidadLinea,
  usuarioGuia,
} from "../utils/guias";
import { BadgeEstadoGuia } from "./BadgeEstadoGuia";
import { Modal } from "./Modal";

const th =
  "px-3 py-2 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-3 py-2.5 text-sm align-top";

function Dato({ etiqueta, children }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-texto-secundario">{etiqueta}</p>
      <p className="mt-0.5 truncate text-sm text-texto">{children || "—"}</p>
    </div>
  );
}

export function ModalDetalleGuia({
  guia,
  cargando = false,
  error = null,
  titulo = "Detalle de la guía",
  onCerrar,
}) {
  const lineas = lineasActivas(guia);
  const observaciones = observacionesGuia(guia);
  const motivoRechazo = motivoRechazoGuia(guia);

  return (
    <Modal
      titulo={titulo}
      descripcion={guia ? codigoGuia(guia) : "Guía de transferencia"}
      onCerrar={onCerrar}
      ancho="lg"
      pie={
        <Button variant="secondary" inline onClick={onCerrar}>
          Cerrar
        </Button>
      }
    >
      {cargando ? (
        <p className="py-8 text-center text-texto-secundario">
          Cargando detalle de la guía…
        </p>
      ) : error ? (
        <p className="rounded-campo border border-peligro/40 bg-peligro-fondo px-4 py-3 text-sm text-peligro">
          {error}
        </p>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-base font-semibold text-texto">{codigoGuia(guia)}</p>
            <BadgeEstadoGuia guia={guia} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Dato etiqueta="Origen">
              {etiquetaLocalRegistro(guia, "local_origen")}
            </Dato>
            <Dato etiqueta="Destino">
              {etiquetaLocalRegistro(guia, "local_destino")}
            </Dato>
            <Dato etiqueta="Creada">{fechaCreacionGuia(guia)}</Dato>
            <Dato etiqueta="Actualizada">{fechaActualizacionGuia(guia)}</Dato>
            <Dato etiqueta="Usuario responsable">{usuarioGuia(guia)}</Dato>
            {fechaDespachoGuia(guia) !== "—" && (
              <Dato etiqueta="Despachada">{fechaDespachoGuia(guia)}</Dato>
            )}
            {fechaRecepcionGuia(guia) !== "—" && (
              <Dato etiqueta="Recibida">{fechaRecepcionGuia(guia)}</Dato>
            )}
          </div>

          {observaciones && (
            <div>
              <p className="text-xs font-medium text-texto-secundario">Observaciones</p>
              <p className="mt-1 rounded-campo border border-borde bg-superficie-suave px-3 py-2 text-sm leading-5 text-texto">
                {observaciones}
              </p>
            </div>
          )}

          {motivoRechazo && (
            <div>
              <p className="text-xs font-medium text-texto-secundario">
                Motivo de rechazo
              </p>
              <p className="mt-1 rounded-campo border border-peligro/40 bg-peligro-fondo px-3 py-2 text-sm leading-5 text-peligro">
                {motivoRechazo}
              </p>
            </div>
          )}

          <div>
            <h3 className="mb-2 text-sm font-semibold text-texto">
              Líneas transportadas
            </h3>

            {lineas.length === 0 ? (
              <p className="rounded-campo border border-borde bg-superficie-suave px-3 py-4 text-center text-sm text-texto-secundario">
                Esta guía no tiene líneas activas.
              </p>
            ) : (
              <div className="overflow-hidden rounded-campo border border-borde">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-b border-borde">
                        <th className={th}>Tipo</th>
                        <th className={th}>Ítem</th>
                        <th className={`${th} text-right`}>Enviada</th>
                        <th className={`${th} text-right`}>Recibida</th>
                        <th className={th}>Unidad</th>
                        <th className={th}>Estado</th>
                      </tr>
                    </thead>

                    <tbody>
                      {lineas.map((linea, indice) => {
                        const estado = estadoLinea(linea);
                        const claseEstado =
                          ESTILOS_ESTADO_LINEA[estado] ??
                          "bg-chip text-texto-secundario";

                        return (
                          <tr
                            key={linea.id ?? `${linea.cantidad}-${indice}`}
                            className="border-t border-borde align-top"
                          >
                            <td className={`${td} whitespace-nowrap text-texto-secundario`}>
                              {tipoLinea(linea)}
                            </td>
                            <td className={`${td} max-w-[260px] font-medium text-texto`}>
                              {etiquetaLinea(linea)}
                            </td>
                            <td className={`${td} text-right tabular-nums`}>
                              {cantidad(linea.cantidad)}
                            </td>
                            <td className={`${td} text-right tabular-nums`}>
                              {cantidad(cantidadRecibidaLinea(linea))}
                            </td>
                            <td className={`${td} whitespace-nowrap text-texto-secundario`}>
                              {unidadLinea(linea) || "—"}
                            </td>
                            <td className={`${td} whitespace-nowrap`}>
                              <span
                                className={`inline-flex rounded-campo px-2 py-0.5 text-xs font-semibold ${claseEstado}`}
                              >
                                {estado || "—"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
