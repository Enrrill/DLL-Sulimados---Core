export function VentasListadoPage() {
return (
    <section className="rounded-[var(--radius-tarjeta)] border border-dashed border-borde-fuerte bg-superficie p-8 text-center">
    <h2 className="text-base font-semibold text-texto">
        Listado de Ventas (Módulo de Daniel)
    </h2>
    <p className="mt-2 text-sm text-texto-secundario">
        Aquí irá la tabla de ventas facturadas/entregadas, buscador, filtros y
        montos en USD/Bs usando{" "}
        <code className="rounded bg-chip px-1.5 py-0.5 text-xs">obtenerVentas()</code>,{" "}
        <code className="rounded bg-chip px-1.5 py-0.5 text-xs">BadgeEstado</code> y{" "}
        <code className="rounded bg-chip px-1.5 py-0.5 text-xs">MontoDobleMoneda</code>.
    </p>
    </section>
);
}