import { useState } from "react";

export function ModalConfirm({
abierto,
titulo = "Confirmar acción",
mensaje = "¿Estás seguro de que deseas continuar?",
textoConfirmar = "Confirmar",
textoCancelar = "Cancelar",
variante = "peligro", // "peligro" | "marca"
requiereMotivo = false,
placeholderMotivo = "Escribe el motivo...",
onConfirmar,
onCancelar,
}) {
const [motivo, setMotivo] = useState("");

if (!abierto) return null;

const botonConfirmarClases =
    variante === "peligro"
    ? "bg-peligro text-white hover:opacity-90"
    : "bg-marca text-white hover:bg-marca-hover";

const deshabilitado = requiereMotivo && motivo.trim().length < 3;

const handleCancelar = () => {
    setMotivo("");
    onCancelar?.();
};

const handleConfirmar = () => {
    const motivoLimpio = motivo.trim();
    setMotivo("");
    onConfirmar?.(motivoLimpio);
};

return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
    <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-[var(--radius-tarjeta)] border border-borde bg-superficie p-6 shadow-xl"
    >
        <h3 className="text-base font-semibold text-texto">{titulo}</h3>
        <p className="mt-2 text-sm text-texto-secundario">{mensaje}</p>

        {requiereMotivo && (
        <div className="mt-4">
            <label className="mb-1 block text-xs font-medium text-texto">
            Motivo (obligatorio)
            </label>
            <textarea
            rows={3}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={placeholderMotivo}
            className="w-full rounded-[var(--radius-campo)] border border-borde bg-superficie-suave px-3 py-2 text-sm text-texto placeholder:text-icono focus:border-marca focus:outline-none"
            />
        </div>
        )}

        <div className="mt-6 flex justify-end gap-2.5">
        <button
            type="button"
            onClick={handleCancelar}
            className="rounded-[var(--radius-campo)] border border-borde bg-superficie px-4 py-2 text-sm font-medium text-texto-secundario hover:bg-chip"
        >
            {textoCancelar}
        </button>
        <button
            type="button"
            disabled={deshabilitado}
            onClick={handleConfirmar}
            className={`rounded-[var(--radius-campo)] px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${botonConfirmarClases}`}
        >
            {textoConfirmar}
        </button>
        </div>
    </div>
    </div>
);
}