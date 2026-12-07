/**
 * ModalDespacharGuia.jsx — Confirmación de despacho (BORRADOR → EN_TRANSITO).
 *
 * POST /api/v1/inventory/guias-transferencia/{id}/despachar/ sin body.
 * La operación descuenta/compromete stock en el local de origen, por eso se
 * confirma explícitamente.
 */

import { useState } from "react";
import { Button } from "../../../components/Button";
import { localesInvolucrados } from "../utils/presentacion";
import { codigoGuia, cantidadLineas } from "../utils/guias";
import { Modal } from "../../../components/Modal";

export function ModalDespacharGuia({ guia, onConfirmar, onCerrar }) {
  const [enviando, setEnviando] = useState(false);
  const [errorServidor, setErrorServidor] = useState("");

  async function confirmar() {
    setEnviando(true);
    const resultado = await onConfirmar();
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(resultado?.mensaje || "No se pudo despachar la guía.");
    }
  }

  return (
    <Modal
      titulo="Despachar guía de transferencia"
      descripcion={codigoGuia(guia)}
      onCerrar={onCerrar}
      ancho="sm"
      pie={
        <>
          <Button variant="secondary" inline onClick={onCerrar}>
            Cancelar
          </Button>
          <Button inline loading={enviando} loadingText="Despachando…" onClick={confirmar}>
            Sí, despachar
          </Button>
        </>
      }
    >
      <div className="flex gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-alerta-fondo text-alerta">
          <svg
            viewBox="0 0 24 24"
            width={20}
            height={20}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 7h11v10H3z" />
            <path d="M14 10h4l3 3v4h-7" />
            <circle cx="7" cy="18" r="1.6" />
            <circle cx="17" cy="18" r="1.6" />
          </svg>
        </span>

        <div className="min-w-0 space-y-1.5 text-sm leading-5">
          <p className="font-medium text-texto">
            El stock se descontará del local de origen y la guía pasará a
            «En tránsito».
          </p>
          <p className="text-texto-secundario">
            Ruta: <strong className="text-texto">{localesInvolucrados(guia)}</strong>
          </p>
          <p className="text-texto-secundario">
            Líneas: <strong className="text-texto">{cantidadLineas(guia)}</strong>
          </p>

          {errorServidor && (
            <p
              role="alert"
              className="rounded-campo border border-peligro/40 bg-peligro-fondo px-3 py-2 text-peligro"
            >
              {errorServidor}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
