/**
 * ModalConfirmacion.jsx — Diálogo reutilizable de confirmación destructiva.
 *
 * Se usa antes de eliminar una fila del inventario. Muestra el ítem afectado,
 * advierte que la acción no se puede deshacer y exige un clic explícito en el
 * botón rojo de confirmación.
 *
 * Props:
 *   titulo          : string
 *   mensaje         : string
 *   detalle         : string — nombre/descripción del registro afectado
 *   textoConfirmar  : string — default "Eliminar"
 *   onConfirmar     : fn
 *   onCerrar        : fn
 */

import { Button } from "../../../components/Button";
import { Modal } from "./Modal";

export function ModalConfirmacion({
  titulo = "Confirmar acción",
  mensaje,
  detalle,
  textoConfirmar = "Eliminar",
  onConfirmar,
  onCerrar,
}) {
  return (
    <Modal
      titulo={titulo}
      onCerrar={onCerrar}
      ancho="sm"
      pie={
        <>
          <Button variant="secondary" inline onClick={onCerrar}>
            Cancelar
          </Button>

          <button
            type="button"
            onClick={onConfirmar}
            className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-campo border border-transparent bg-peligro px-4 text-sm font-medium whitespace-nowrap text-white transition-colors duration-120 hover:bg-[#a82333] focus-visible:outline-peligro"
          >
            {textoConfirmar}
          </button>
        </>
      }
    >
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

        <div className="min-w-0 space-y-1.5">
          <p className="text-sm leading-5 text-texto">{mensaje}</p>

          {detalle && (
            <p className="truncate text-sm leading-5 font-medium text-texto">
              {detalle}
            </p>
          )}

          <p className="text-xs leading-4 text-texto-secundario">
            Esta acción no se puede deshacer.
          </p>
        </div>
      </div>
    </Modal>
  );
}
