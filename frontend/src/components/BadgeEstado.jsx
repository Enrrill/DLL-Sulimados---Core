const ESTILOS_ESTADO = {
cotizado: {
    etiqueta: "Cotizado",
    clases: "bg-chip text-texto-secundario",
},
confirmado: {
    etiqueta: "Confirmado",
    clases: "bg-marca-fondo text-marca",
},
en_produccion: {
    etiqueta: "En producción",
    clases: "bg-alerta-fondo text-alerta",
},
listo: {
    etiqueta: "Listo para entregar",
    clases: "bg-info-fondo text-info",
},
entregado: {
    etiqueta: "Entregado",
    clases: "bg-exito-fondo text-exito",
},
facturado: {
    etiqueta: "Facturado",
    clases: "bg-exito-fondo text-exito",
},
anulado: {
    etiqueta: "Anulado",
    clases: "bg-peligro-fondo text-peligro",
},
};

export function BadgeEstado({ estado, className = "" }) {
const config = ESTILOS_ESTADO[estado] || {
    etiqueta: estado || "Sin estado",
    clases: "bg-chip text-texto-secundario",
};

return (
    <span
    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${config.clases} ${className}`}
    >
    {config.etiqueta}
    </span>
);
}