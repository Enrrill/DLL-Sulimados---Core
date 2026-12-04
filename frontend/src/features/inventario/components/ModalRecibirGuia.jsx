/**
 * ModalRecibirGuia.jsx — Recepción de una guía EN_TRANSITO.
 *
 * POST /api/v1/inventory/guias-transferencia/{id}/recibir/
 *   - Recepción completa: sin body (`{}`).
 *   - Recepción parcial: `{ cantidades: { "<linea_id>": "12.0000" } }`.
 *
 * Si todas las cantidades coinciden con lo enviado se envía la recepción
 * completa; si alguna difiere se envían las cantidades por línea para que el
 * backend marque `DESVIADA` cuando corresponda.
 */

import { useId, useMemo, useState } from "react";
import { Button } from "../../../components/Button";
import {
  compararDecimales,
  formatearCantidad,
} from "../../../utils/decimales";
import {
  cantidadRecibidaLinea,
  codigoGuia,
  etiquetaLinea,
  lineasActivas,
  unidadLinea,
} from "../utils/guias";
import { Modal } from "./Modal";

function esCantidadNoNegativa(valor) {
  const texto = String(valor ?? "").trim();
  if (texto === "") return false;
  const numero = Number(texto.replace(",", "."));
  return Number.isFinite(numero) && numero >= 0;
}

export function ModalRecibirGuia({ guia, onGuardar, onCerrar }) {
  const idObservaciones = useId();
  const lineas = useMemo(() => lineasActivas(guia), [guia]);

  const [cantidades, setCantidades] = useState(() => {
    const iniciales = {};
    lineas.forEach((linea) => {
      if (linea.id == null) return;
      const recibida = cantidadRecibidaLinea(linea);
      iniciales[linea.id] = String(recibida ?? linea.cantidad ?? "");
    });
    return iniciales;
  });

  const [observaciones, setObservaciones] = useState("");
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState("");
  const [enviando, setEnviando] = useState(false);

  const lineasConId = lineas.filter((linea) => linea.id != null);
  const puedeRecepcionParcial = lineasConId.length > 0;

  function cambiar(lineaId, valor) {
    setCantidades((previas) => ({ ...previas, [lineaId]: valor }));
    setErrores((previos) => ({ ...previos, [lineaId]: undefined }));
    setErrorServidor("");
  }

  function validar() {
    const nuevos = {};

    lineasConId.forEach((linea) => {
      const valor = cantidades[linea.id];

      if (!esCantidadNoNegativa(valor)) {
        nuevos[linea.id] = "Ingresa una cantidad mayor o igual a 0.";
        return;
      }

      if (compararDecimales(valor, linea.cantidad) > 0) {
        nuevos[linea.id] = "No puede superar la cantidad enviada.";
      }
    });

    return nuevos;
  }

  async function enviar(evento) {
    evento.preventDefault();
    const nuevos = validar();
    setErrores(nuevos);

    if (Object.keys(nuevos).length > 0) return;

    let cantidadesEnvio;

    if (puedeRecepcionParcial) {
      const todasIguales = lineasConId.every(
        (linea) => compararDecimales(cantidades[linea.id], linea.cantidad) === 0
      );

      if (!todasIguales) {
        cantidadesEnvio = {};
        lineasConId.forEach((linea) => {
          cantidadesEnvio[linea.id] = String(cantidades[linea.id])
            .trim()
            .replace(",", ".");
        });
      }
    }

    setEnviando(true);
    const resultado = await onGuardar({
      cantidades: cantidadesEnvio,
      observaciones,
    });
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(resultado?.mensaje || "No se pudo recibir la guía.");
    }
  }

  return (
    <Modal
      titulo="Recibir guía de transferencia"
      descripcion={codigoGuia(guia)}
      onCerrar={onCerrar}
      ancho="lg"
      pie={
        <>
          <Button variant="secondary" inline onClick={onCerrar}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="form-recibir-guia"
            inline
            loading={enviando}
            loadingText="Recibiendo…"
          >
            Confirmar recepción
          </Button>
        </>
      }
    >
      <form
        id="form-recibir-guia"
        onSubmit={enviar}
        noValidate
        className="flex flex-col gap-4"
      >
        {errorServidor && (
          <p
            role="alert"
            className="rounded-campo border border-peligro/40 bg-peligro-fondo px-4 py-3 text-sm text-peligro"
          >
            {errorServidor}
          </p>
        )}

        <p className="text-sm leading-5 text-texto-secundario">
          Deja las cantidades iguales a las enviadas para confirmar la recepción
          completa. Si alguna es menor, la línea quedará como desviada.
        </p>

        {lineas.length === 0 ? (
          <p className="rounded-campo border border-borde bg-superficie-suave px-3 py-4 text-center text-sm text-texto-secundario">
            La guía no tiene líneas activas para recibir.
          </p>
        ) : (
          <div className="overflow-hidden rounded-campo border border-borde">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b border-borde bg-superficie-suave">
                    <th className="px-3 py-2 text-left text-xs font-medium text-texto-secundario">
                      Ítem
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-medium text-texto-secundario">
                      Enviada
                    </th>
                    <th className="px-3 py-2 text-right text-xs font-medium text-texto-secundario">
                      Recibida
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-medium text-texto-secundario">
                      Unidad
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {lineas.map((linea, indice) => {
                    const editable = linea.id != null;

                    return (
                      <tr
                        key={linea.id ?? `linea-${indice}`}
                        className="border-t border-borde align-top"
                      >
                        <td className="max-w-[260px] px-3 py-2.5 text-sm font-medium text-texto">
                          {etiquetaLinea(linea)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-sm tabular-nums text-texto-secundario">
                          {formatearCantidad(linea.cantidad)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {editable ? (
                            <div className="flex flex-col items-end gap-1">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                inputMode="decimal"
                                value={cantidades[linea.id] ?? ""}
                                onChange={(e) => cambiar(linea.id, e.target.value)}
                                aria-invalid={
                                  errores[linea.id] ? "true" : undefined
                                }
                                className={`h-8 w-28 rounded-campo border bg-superficie px-2 text-right text-sm tabular-nums text-texto focus:outline-none ${
                                  errores[linea.id]
                                    ? "border-peligro ring-1 ring-peligro"
                                    : "border-borde-fuerte focus:border-marca-foco focus:ring-1 focus:ring-marca-foco"
                                }`}
                              />
                              {errores[linea.id] && (
                                <span className="text-xs text-peligro">
                                  {errores[linea.id]}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-sm text-texto-secundario">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-sm text-texto-secundario">
                          {unidadLinea(linea) || "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!puedeRecepcionParcial && lineas.length > 0 && (
          <p className="text-xs leading-4 text-texto-secundario">
            El backend no devolvió ids de línea; solo se puede registrar la
            recepción completa.
          </p>
        )}

        <div className="flex flex-col gap-2">
          <label
            htmlFor={idObservaciones}
            className="text-xs leading-4 font-medium tracking-[0.1px]"
          >
            Observaciones de recepción (opcional)
          </label>
          <textarea
            id={idObservaciones}
            rows={3}
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            placeholder="Novedades, faltantes o daños detectados…"
            className="w-full resize-y rounded-campo border border-borde-fuerte bg-superficie px-3 py-2 text-sm text-texto transition-[border-color,box-shadow] duration-120 placeholder:text-borde-fuerte focus:border-marca-foco focus:ring-1 focus:ring-marca-foco focus:outline-none"
          />
        </div>
      </form>
    </Modal>
  );
}
