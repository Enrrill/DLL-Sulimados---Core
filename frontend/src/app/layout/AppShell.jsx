import { useState } from "react";
import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

export function AppShell() {
const [menuAbierto, setMenuAbierto] = useState(false);

return (
    <div className="flex h-screen overflow-hidden bg-fondo">
    <Sidebar abierto={menuAbierto} onCerrar={() => setMenuAbierto(false)} />

    <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar onAbrirMenu={() => setMenuAbierto(true)} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <Outlet />
        </main>
    </div>
    </div>
);
}