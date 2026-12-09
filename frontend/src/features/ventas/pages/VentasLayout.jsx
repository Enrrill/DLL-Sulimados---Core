import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

const PESTANAS = [
{ label: "Ventas", to: "/ventas/listado" },
{ label: "Pedidos por entregar", to: "/ventas/pedidos-abiertos" },
];

export function VentasLayout() {
const { pathname } = useLocation();
const enFormulario =
    pathname.includes("/nuevo") || pathname.includes("/editar");

return (
    <div className="space-y-6">
      {/* Encabezado del módulo */}
    <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
        <h1 className="text-2xl font-bold text-texto">Ventas y pedidos</h1>
        <p className="text-sm text-texto-secundario">
            Gestión de ventas registradas y seguimiento de pedidos en producción
        </p>
        </div>

        {!enFormulario && (
        <Link
            to="/ventas/nuevo"
            className="inline-flex items-center gap-2 rounded-[var(--radius-campo)] bg-marca px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-marca-hover"
        >
            <span>+ Nuevo pedido</span>
        </Link>
        )}
    </div>

      {/* Barra de pestañas */}
    <div className="border-b border-borde">
        <nav className="-mb-px flex gap-6" aria-label="Vistas de ventas">
        {PESTANAS.map((tab) => (
            <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
                `border-b-2 pb-3 text-sm font-medium transition-colors ${
                isActive
                    ? "border-marca text-marca"
                    : "border-transparent text-texto-secundario hover:border-borde-fuerte hover:text-texto"
                }`
            }
            >
            {tab.label}
            </NavLink>
        ))}
        </nav>
    </div>

    <Outlet />
    </div>
);
}