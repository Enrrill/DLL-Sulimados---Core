/**
 * ModalDesperdicioLote.jsx — Marcar un lote como DESPERDICIO.
 *
 * POST /api/v1/inventory/lotes/{id}/marcar-desperdicio/ con `motivo`
 * obligatorio. `cantidad` es obligatoria para materiales no continuos y
 * opcional para continuos (si se omite, se descarta todo el remanente).
 *
 * Doble paso: formulario → confirmación explícita, porque la acción es
 * irreversible y descuenta stock. Solo `admin` / `gerente`.
 */

import { useState } from "react";
import { Button } from "../../../components/Button";
import { TextField } from "../../../components/TextField";
import { Modal } from "../../../components/Modal";
import { esLoteContinuo, etiquetaLote } from "../utils/lotes";

const ID_FORMULARIO = "form-desperdicio-lote";

function numero(valor) {
  return Number(String(valor ?? "").replace(",", "."));
}

function decimal(valor) {
  if (valor === null || valor === undefined || valor === "") return "—";
  const n = Number(valor);
  return Number.isNaN(n) ? String(valor) : n.toLocaleString("es-VE", { maximumFractionDigits: 4 });
}

export function ModalDesperdicioLote({ lote, onGuardar, onCerrar }) {
  const continuo = esLoteContinuo(lote);
  const [motivo, setMotivo] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [errores, setErrores] = useState({});
  const [paso, setPaso] = useState("formulario");

  const remanente = continuo ? lote?.longitud_actual : lote?.cantidad;

  function continuar(evento) {
    evento.preventDefault();
    const nuevos = {};

    if (!motivo.trim()) nuevos.motivo = "El motivo del desperdicio es obligatorio.";
    if (!continuo) {
      if (String(cantidad).trim() === "" || Number.isNaN(numero(cantidad))) {
        nuevos.cantidad = "Ingresa la cantidad a descartar.";
      } else if (numero(cantidad) <= 0) {
        nuevos.cantidad = "La cantidad debe ser mayor que 0.";
      }
    } else if (String(cantidad).trim() !== "") {
      if (Number.isNaN(numero(cantidad)) || numero(cantidad) <= 0) {
        nuevos.cantidad = "La cantidad debe ser mayor que 0 o quedar vacía.";
      }
    }

    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    setPaso("confirmar");
  }

  function confirmar() {
    onGuardar({
      motivo: motivo.trim(),
      cantidad:
        String(cantidad).trim() === "" ? undefined : String(cantidad).trim(),
    });
  }

  const cantidadFinal =
    String(cantidad).trim() === "" ? "todo el remanente" : `${cantidad} unidades`;

  return (
    <Modal
      titulo={
        paso === "confirmar" ? "Confirmar desperdicio" : "Marcar lote como desperdicio"
      }
      descripcion={etiquetaLote(lote)}
      onCerrar={onCerrar}
      ancho={paso === "confirmar" ? "sm" : "md"}
      pie={
        paso === "confirmar" ? (
          <>
            <Button variant="secondary" inline onClick={() => setPaso("formulario")}>
              Volver
            </Button>
            <button
              type="button"
              onClick={confirmar}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-campo border border-transparent bg-peligro px-4 text-sm font-medium whitespace-nowrap text-white transition-colors duration-120 hover:bg-[#a82333] focus-visible:outline-peligro"
            >
              Sí, marcar desperdicio
            </button>
          </>
        ) : (
          <>
            <Button variant="secondary" inline onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" form={ID_FORMULARIO} inline>
              Continuar
            </Button>
          </>
        )
      }
    >
      {paso === "confirmar" ? (
        <div className="flex gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-peligro-fondo text-peligro">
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
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
              <path d="M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
            </svg>
          </span>

          <div className="min-w-0 space-y-1.5 text-sm leading-5">
            <p className="font-medium text-texto">
              Esta acción es irreversible y descuenta stock del inventario.
            </p>
            <p className="text-texto-secundario">
              Lote: <strong className="text-texto">{lote?.numero_lote ?? "—"}</strong>
            </p>
            <p className="text-texto-secundario">
              Motivo: <strong className="text-texto">{motivo.trim()}</strong>
            </p>
            <p className="text-texto-secundario">
              Cantidad a descartar:{" "}
              <strong className="text-texto">{cantidadFinal}</strong>
              {continuo && String(cantidad).trim() === "" && remanente != null && (
                <span className="block text-xs">
                  Remanente actual: {decimal(remanente)}
                </span>
              )}
            </p>
          </div>
        </div>
      ) : (
        <form
          id={ID_FORMULARIO}
          onSubmit={continuar}
          noValidate
          className="flex flex-col gap-5"
        >
          <p className="rounded-campo border border-alerta/40 bg-alerta-fondo px-4 py-3 text-sm text-alerta">
            Marcar un lote como desperdicio es irreversible y descuenta stock.
          </p>

          <TextField
            label="Motivo *"
            type="text"
            value={motivo}
            onChange={(e) => {
              setMotivo(e.target.value);
              setErrores((previos) => ({ ...previos, motivo: undefined }));
            }}
            placeholder="Ej. Material dañado, contaminado o vencido"
            error={errores.motivo}
            autoFocus
          />

          <TextField
            label={continuo ? "Cantidad (opcional)" : "Cantidad *"}
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={cantidad}
            onChange={(e) => {
              setCantidad(e.target.value);
              setErrores((previos) => ({ ...previos, cantidad: undefined }));
            }}
            placeholder={continuo ? "Vacío = todo el remanente" : "0.0000"}
            error={errores.cantidad}
            labelAside={
              remanente != null ? (
                <span className="text-xs text-texto-secundario">
                  Remanente: {decimal(remanente)}
                </span>
              ) : null
            }
          />

          {continuo && (
            <p className="text-xs leading-4 text-texto-secundario">
              En materiales continuos puedes dejar la cantidad vacía para descartar
              todo el remanente del lote.
            </p>
          )}
        </form>
      )}
    </Modal>
  );
}
