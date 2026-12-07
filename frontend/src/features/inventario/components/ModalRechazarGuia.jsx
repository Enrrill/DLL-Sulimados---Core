/**
 * ModalRechazarGuia.jsx — Rechazo de una guía EN_TRANSITO.
 *
 * POST /api/v1/inventory/guias-transferencia/{id}/rechazar/ con `motivo`
 * obligatorio. El motivo se conserva en `motivo_rechazo` y se muestra tanto en
 * el listado como en el detalle.
 */

import { useId, useState } from "react";
import { Button } from "../../../components/Button";
import { localesInvolucrados } from "../utils/presentacion";
import { codigoGuia } from "../utils/guias";
import { Modal } from "../../../components/Modal";

export function ModalRechazarGuia({ guia, onGuardar, onCerrar }) {
  const idMotivo = useId();
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const [errorServidor, setErrorServidor] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    const limpio = motivo.trim();

    if (!limpio) {
      setError("El motivo del rechazo es obligatorio.");
      return;
    }
    setError("");

    setEnviando(true);
    const resultado = await onGuardar({ motivo: limpio });
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(resultado?.mensaje || "No se pudo rechazar la guía.");
    }
  }

  return (
    <Modal
      titulo="Rechazar guía de transferencia"
      descripcion={codigoGuia(guia)}
      onCerrar={onCerrar}
      ancho="sm"
      pie={
        <>
          <Button variant="secondary" inline onClick={onCerrar}>
            Cancelar
          </Button>
          <button
            type="submit"
            form="form-rechazar-guia"
            disabled={enviando}
            className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-campo border border-transparent bg-peligro px-4 text-sm font-medium whitespace-nowrap text-white transition-colors duration-120 hover:enabled:bg-[#a82333] disabled:cursor-default disabled:opacity-50 focus-visible:outline-peligro"
          >
            {enviando ? "Rechazando…" : "Rechazar guía"}
          </button>
        </>
      }
    >
      <form
        id="form-rechazar-guia"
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
          Ruta: <strong className="text-texto">{localesInvolucrados(guia)}</strong>
        </p>

        <div className="flex flex-col gap-2">
          <label
            htmlFor={idMotivo}
            className="text-xs leading-4 font-medium tracking-[0.1px]"
          >
            Motivo del rechazo *
          </label>
          <textarea
            id={idMotivo}
            rows={3}
            value={motivo}
            onChange={(e) => {
              setMotivo(e.target.value);
              setError("");
              setErrorServidor("");
            }}
            placeholder="Explica por qué se rechaza la transferencia"
            aria-invalid={error ? "true" : undefined}
            autoFocus
            className={`w-full resize-y rounded-campo border bg-superficie px-3 py-2 text-sm text-texto transition-[border-color,box-shadow] duration-120 placeholder:text-borde-fuerte focus:outline-none ${
              error
                ? "border-peligro ring-1 ring-peligro"
                : "border-borde-fuerte focus:border-marca-foco focus:ring-1 focus:ring-marca-foco"
            }`}
          />
          {error && <p className="text-xs text-peligro">{error}</p>}
        </div>
      </form>
    </Modal>
  );
}
