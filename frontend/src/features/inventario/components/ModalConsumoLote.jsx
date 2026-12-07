/**
 * ModalConsumoLote.jsx — Registro de consumo de un lote.
 *
 * POST /api/v1/inventory/lotes/{id}/consumo/ con `cantidad` y `referencia`.
 * La acción se deshabilita en la tabla si el lote está `VENCIDO` o en
 * `DESPERDICIO`; este modal repite la salvaguarda.
 */

import { useState } from "react";
import { Button } from "../../../components/Button";
import { TextField } from "../../../components/TextField";
import { Modal } from "../../../components/Modal";
import { etiquetaLote } from "../utils/lotes";

const ID_FORMULARIO = "form-consumo-lote";

function numero(valor) {
  return Number(String(valor ?? "").replace(",", "."));
}

export function ModalConsumoLote({ lote, onGuardar, onCerrar }) {
  const [cantidad, setCantidad] = useState("");
  const [referencia, setReferencia] = useState("");
  const [errores, setErrores] = useState({});

  const bloqueado = lote?.estado === "VENCIDO" || lote?.estado === "DESPERDICIO";

  function enviar(evento) {
    evento.preventDefault();
    if (bloqueado) return;

    if (String(cantidad).trim() === "" || Number.isNaN(numero(cantidad))) {
      setErrores({ cantidad: "Ingresa una cantidad válida." });
      return;
    }
    if (numero(cantidad) <= 0) {
      setErrores({ cantidad: "La cantidad debe ser mayor que 0." });
      return;
    }

    onGuardar({
      cantidad: String(cantidad).trim(),
      referencia: referencia.trim(),
    });
  }

  return (
    <Modal
      titulo="Registrar consumo"
      descripcion={etiquetaLote(lote)}
      onCerrar={onCerrar}
      pie={
        <>
          <Button variant="secondary" inline onClick={onCerrar}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form={ID_FORMULARIO}
            inline
            disabled={bloqueado}
          >
            Registrar consumo
          </Button>
        </>
      }
    >
      {bloqueado ? (
        <p className="rounded-campo border border-peligro/40 bg-peligro-fondo px-4 py-3 text-sm text-peligro">
          No se puede consumir un lote {lote?.estado === "VENCIDO" ? "vencido" : "en desperdicio"}.
        </p>
      ) : (
        <form
          id={ID_FORMULARIO}
          onSubmit={enviar}
          noValidate
          className="flex flex-col gap-5"
        >
          <TextField
            label="Cantidad *"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={cantidad}
            onChange={(e) => {
              setCantidad(e.target.value);
              setErrores((previos) => ({ ...previos, cantidad: undefined }));
            }}
            placeholder="0.0000"
            error={errores.cantidad}
            autoFocus
          />

          <TextField
            label="Referencia"
            type="text"
            value={referencia}
            onChange={(e) => setReferencia(e.target.value)}
            placeholder="Orden de producción, venta o documento"
            autoComplete="off"
          />
        </form>
      )}
    </Modal>
  );
}
