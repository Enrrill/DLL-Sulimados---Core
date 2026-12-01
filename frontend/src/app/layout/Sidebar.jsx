import { useState } from "react";
import { NavLink } from "react-router-dom";

const MENU_ITEMS = [
{ label: "Dashboard", to: "/", end: true },
{ label: "Inventario", to: "/inventario" },
{ label: "Ventas y pedidos", to: "/ventas" },
{ label: "Compras", to: "/compras" },
{ label: "Clientes", to: "/clientes" },
{ label: "Proveedores", to: "/proveedores" },
{ label: "Reportes", to: "/reportes" },
{ label: "Auditoría", to: "/auditoria" },
];

export function Sidebar({
abierto,
onCerrar,
logoUrl = "/logo.png",
usuarioNombre = "Juanito Perez",
}) {
const [logoError, setLogoError] = useState(false);

return (
    <>
    {abierto && (
        <div
        className="fixed inset-0 z-30 bg-black/40 lg:hidden"
        onClick={onCerrar}
        aria-hidden="true"
        />
    )}

    <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-menu text-menu-texto transition-transform duration-200 lg:static lg:translate-x-0 ${
        abierto ? "translate-x-0" : "-translate-x-full"
        }`}
    >
        {/* Cabecera / Logo */}
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <div className="flex items-center gap-2.5">
            {logoUrl && !logoError ? (
            <img
                src={logoUrl}
                alt="Logo DLL Sublimados"
                onError={() => setLogoError(true)}
                className="h-9 w-9 rounded-lg bg-white/10 object-contain p-1"
            />
            ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-marca text-sm font-bold text-white">
                DLL
            </span>
            )}
            <span className="text-base font-semibold tracking-tight text-white">
            DLL Sublimados
            </span>
        </div>

        <button
            type="button"
            onClick={onCerrar}
            className="rounded-md p-1 text-menu-texto hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Cerrar menú"
        >
            ✕
        </button>
        </div>

        {/* Bloque de usuario (Nombre y apellido desde BD cuando se conecte auth) */}
        <div className="border-b border-white/10 px-4 py-3">
        <div className="rounded-lg bg-white/10 px-3 py-2">
            <span className="block text-[11px] font-medium uppercase tracking-wider text-menu-texto/75">
            Usuario
            </span>
            <span className="mt-0.5 block truncate text-sm font-semibold text-white">
            {usuarioNombre}
            </span>
        </div>
        </div>

        {/* Enlaces de navegacion */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {MENU_ITEMS.map((item) => (
            <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onCerrar}
            className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                    ? "bg-marca text-white shadow-sm"
                    : "text-menu-texto hover:bg-white/10 hover:text-white"
                }`
            }
            >
            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
            <span>{item.label}</span>
            </NavLink>
        ))}
        </nav>

        {/* Pie del sidebar */}
        <div className="border-t border-white/10 px-5 py-3 text-xs text-menu-texto/70">
        Sistema de Gestión · v1.0
        </div>
    </aside>
    </>
);
}