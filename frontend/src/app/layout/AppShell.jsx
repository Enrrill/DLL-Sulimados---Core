import { useState } from "react";
import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

// Datos provisionales hasta conectar el estado de autenticación con la BD
const USUARIO_ACTUAL = {
nombre: "Juanito Perez",
rol: "Operador",
};

export function AppShell() {
const [menuAbierto, setMenuAbierto] = useState(false);

return (
    <div className="flex h-screen overflow-hidden bg-fondo">
    <Sidebar
        abierto={menuAbierto}
        onCerrar={() => setMenuAbierto(false)}
        usuarioNombre={USUARIO_ACTUAL.nombre}
    />

    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
        onAbrirMenu={() => setMenuAbierto(true)}
        usuarioNombre={USUARIO_ACTUAL.nombre}
        usuarioRol={USUARIO_ACTUAL.rol}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <Outlet />
        </main>
    </div>
    </div>
);
}