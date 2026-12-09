const PASOS = [
{ id: "cotizado", etiqueta: "Cotizado" },
{ id: "confirmado", etiqueta: "Confirmado" },
{ id: "en_produccion", etiqueta: "Producción" },
{ id: "listo", etiqueta: "Listo" },
{ id: "entregado", etiqueta: "Entregado" },
{ id: "facturado", etiqueta: "Facturado" },
];

export function TimelineEstados({ estadoActual }) {
if (estadoActual === "anulado") {
    return (
    <div className="rounded-[var(--radius-campo)] border border-peligro/30 bg-peligro-fondo px-3 py-2 text-xs font-semibold text-peligro">
        Pedido anulado
    </div>
    );
}

const indiceActual = PASOS.findIndex((p) => p.id === estadoActual);

return (
    <ol className="flex flex-wrap items-center gap-2">
    {PASOS.map((paso, idx) => {
        const completado = indiceActual >= idx;
        const esActual = indiceActual === idx;

        return (
        <li key={paso.id} className="flex items-center gap-2">
            <span
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                esActual
                ? "bg-marca text-white"
                : completado
                    ? "bg-marca-fondo text-marca"
                    : "bg-chip text-texto-secundario"
            }`}
            >
            <span
                className={`h-1.5 w-1.5 rounded-full ${
                esActual ? "bg-white" : completado ? "bg-marca" : "bg-icono"
                }`}
            />
            {paso.etiqueta}
            </span>
            {idx < PASOS.length - 1 && (
            <span className="text-xs text-borde-fuerte" aria-hidden="true">
                →
            </span>
            )}
        </li>
        );
    })}
    </ol>
);
}