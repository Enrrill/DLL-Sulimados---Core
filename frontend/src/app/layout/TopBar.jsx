import { useState } from "react";

const LOCALES = ["Local 1 — Principal", "Local 2 — Centro", "Local 3 — Taller"];

export function TopBar({ onAbrirMenu }) {
const [localActual, setLocalActual] = useState(LOCALES[0]);

return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-borde bg-superficie px-4 sm:px-6">
      {/* Botón hamburguesa solo en móvil */}
    <div className="flex items-center gap-3">
        <button
        type="button"
        onClick={onAbrirMenu}
        className="rounded-lg border border-borde p-2 text-texto-secundario hover:bg-chip lg:hidden"
        aria-label="Abrir menú"
        >
        ☰
        </button>

        <select
        value={localActual}
        onChange={(e) => setLocalActual(e.target.value)}
        aria-label="Seleccionar local"
        className="rounded-[var(--radius-campo)] border border-borde bg-superficie-suave px-3 py-1.5 text-sm font-medium text-texto focus:border-marca focus:outline-none"
        >
        {LOCALES.map((local) => (
            <option key={local} value={local}>
            {local}
            </option>
        ))}
        </select>
    </div>

      {/* Tasa del día y usuario */}
    <div className="flex items-center gap-4">
        <div className="hidden items-center gap-1.5 rounded-full bg-marca-fondo px-3 py-1 text-xs font-medium text-marca sm:flex">
        <span>Tasa BCV:</span>
        <span className="font-semibold">Bs. 36.5 / USD</span>
        </div>

        <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-chip text-xs font-semibold text-marca">
            OP
        </div>
        <span className="hidden text-sm font-medium text-texto md:inline">
            Operador
        </span>
        </div>
    </div>
    </header>
);
}