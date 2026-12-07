/**
 * ModalEntradaLote.jsx — Registro de una entrada de existencias.
 *
 * POST /api/v1/inventory/lotes/{id}/entrada/ con `cantidad`, `referencia` y
 * `origen` (DIRECTA | COMPRA | TRANSFERENCIA | DEVOLUCION).
 */

import { useState } from "react";
import { Button } from "../../../components/Button";
import { TextField } from "../../../components/TextField";
import { CampoSelect } from "../../../components/CampoSelect";
import { Modal } from "../../../components/Modal";
import { ORIGENES_LOTE_OPCIONES, etiquetaLote } from "../utils/lotes";

const ID_FORMULARIO = "form-entrada-lote";

function numero(valor) {
  return Number(String(valor ?? "").replace(",", "."));
}

export function ModalEntradaLote({ lote, onGuardar, onCerrar }) {
  const [cantidad, setCantidad] = useState("");
  const [referencia, setReferencia] = useState("");
  const [origen, setOrigen] = useState("COMPRA");
  const [errores, setErrores] = useState({});

  function enviar(evento) {
    evento.preventDefault();
    const nuevos = {};

    if (String(cantidad).trim() === "" || Number.isNaN(numero(cantidad))) {
      nuevos.cantidad = "Ingresa una cantidad válida.";
    } else if (numero(cantidad) <= 0) {
      nuevos.cantidad = "La cantidad debe ser mayor que 0.";
    }
    if (!origen) nuevos.origen = "Selecciona el origen.";

    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    onGuardar({
      cantidad: String(cantidad).trim(),
      referencia: referencia.trim(),
      origen,
    });
  }

  return (
    <Modal
      titulo="Registrar entrada"
      descripcion={etiquetaLote(lote)}
      onCerrar={onCerrar}
      pie={
        <>
          <Button variant="secondary" inline onClick={onCerrar}>
            Cancelar
          </Button>
          <Button type="submit" form={ID_FORMULARIO} inline>
            Registrar entrada
          </Button>
        </>
      }
    >
      <form
        id={ID_FORMULARIO}
        onSubmit={enviar}
        noValidate
        className="flex flex-col gap-5"
      >
        <div className="grid gap-4 sm:grid-cols-2">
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

          <CampoSelect
            label="Origen *"
            opciones={ORIGENES_LOTE_OPCIONES}
            value={origen}
            onChange={(e) => {
              setOrigen(e.target.value);
              setErrores((previos) => ({ ...previos, origen: undefined }));
            }}
            error={errores.origen}
          />
        </div>

        <TextField
          label="Referencia"
          type="text"
          value={referencia}
          onChange={(e) => setReferencia(e.target.value)}
          placeholder="Factura, guía o documento de respaldo"
          autoComplete="off"
        />
      </form>
    </Modal>
  );
}
