import { Link } from "react-router-dom";

export function NuevoPedidoPage() {
return (
    <section className="rounded-[var(--radius-tarjeta)] border border-dashed border-borde-fuerte bg-superficie p-8">
    <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-texto">
        Nuevo pedido (Módulo de Yoselin)
        </h2>
        <Link
        to="/ventas/pedidos-abiertos"
        className="text-sm font-medium text-marca hover:underline"
        >
        ← Volver a pedidos
        </Link>
    </div>

    <p className="text-sm text-texto-secundario">
        Aquí irá el formulario de registro y edición de pedidos con validaciones
        y vista de factura/nota imprimible usando{" "}
        <code className="rounded bg-chip px-1.5 py-0.5 text-xs">crearPedidoApi()</code>.
    </p>
    </section>
);
}