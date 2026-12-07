/**
 * ModalEstadoLote.jsx — Cambio manual del estado de un lote.
 *
 * PATCH /api/v1/inventory/lotes/{id}/estado/ con uno de: DISPONIBLE,
 * CONSIGNADO, EN_TRANSITO, RESERVADO, DANADO o VENCIDO. Nunca se ofrece
 * `DESPERDICIO`: para eso existe la acción irreversible de desperdicio.
 * Solo `admin` / `gerente`.
 */

import { useState } from "react";
import { Button } from "../../../components/Button";
import { CampoSelect } from "../../../components/CampoSelect";
import { Modal } from "../../../components/Modal";
import { BadgeEstadoLote } from "./BadgeEstadoLote";
import { ESTADOS_LOTE_OPCIONES, etiquetaLote } from "../utils/lotes";

const ID_FORMULARIO = "form-estado-lote";

export function ModalEstadoLote({ lote, onGuardar, onCerrar }) {
  const estados = ESTADOS_LOTE_OPCIONES.filter(
    (opcion) => opcion.valor !== "DESPERDICIO"
  );
  const [estado, setEstado] = useState(
    estados.some((opcion) => opcion.valor === lote?.estado) ? lote.estado : ""
  );
  const [error, setError] = useState("");

  function enviar(evento) {
    evento.preventDefault();

    if (!estado) {
      setError("Selecciona el nuevo estado del lote.");
      return;
    }

    onGuardar(estado);
  }

  return (
    <Modal
      titulo="Cambiar estado del lote"
      descripcion={etiquetaLote(lote)}
      onCerrar={onCerrar}
      ancho="sm"
      pie={
        <>
          <Button variant="secondary" inline onClick={onCerrar}>
            Cancelar
          </Button>
          <Button type="submit" form={ID_FORMULARIO} inline>
            Guardar estado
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
        <div className="flex items-center gap-2 text-sm text-texto-secundario">
          <span>Estado actual:</span>
          <BadgeEstadoLote estado={lote?.estado} />
        </div>

        <CampoSelect
          label="Nuevo estado *"
          opciones={estados}
          placeholder="Selecciona un estado"
          value={estado}
          onChange={(e) => {
            setEstado(e.target.value);
            setError("");
          }}
          error={error}
        />

        <p className="text-xs leading-4 text-texto-secundario">
          El estado DESPERDICIO solo se alcanza con la acción irreversible
          «Marcar desperdicio».
        </p>
      </form>
    </Modal>
  );
}
