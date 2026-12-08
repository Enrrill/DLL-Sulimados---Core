import { useState } from "react";

const LOCALES = ["Local 1 — Principal", "Local 2 — Centro", "Local 3 — Taller"];

function obtenerIniciales(nombre = "") {
const partes = nombre.trim().split(/\s+/).filter(Boolean);
if (partes.length === 0) return "US";
if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

export function TopBar({
onAbrirMenu,
usuarioNombre = "Juanito Perez",
usuarioRol = "Operador",
}) {
const [localActual, setLocalActual] = useState(LOCALES[0]);
const iniciales = obtenerIniciales(usuarioNombre);

return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-borde bg-superficie px-4 sm:px-6">
      {/* Botón hamburguesa solo en móvil y selector de local */}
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

      {/* Tasa del día y rol del usuario */}
    <div className="flex items-center gap-4">
        <div className="hidden items-center gap-1.5 rounded-full bg-marca-fondo px-3 py-1 text-xs font-medium text-marca sm:flex">
        <span>Tasa BCV:</span>
        <span className="font-semibold">Bs. 36.5 / USD</span>
        </div>

        <div className="flex items-center gap-2.5">
        <div
            title={usuarioNombre}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-chip text-xs font-semibold text-marca"
        >
            {iniciales}
        </div>
        <div className="hidden flex-col leading-tight md:flex">
            <span className="text-[11px] font-medium uppercase tracking-wider text-texto-secundario">
            Rol
            </span>
            <span className="text-sm font-semibold text-texto">
            {usuarioRol}
            </span>
        </div>
        </div>
    </div>
    </header>
);
}