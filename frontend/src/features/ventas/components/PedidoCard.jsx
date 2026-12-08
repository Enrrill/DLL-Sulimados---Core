import { EtapasProduccion } from "./EtapasProduccion";

const ETIQUETAS_ESTADO = {
  cotizado: { texto: "Cotizado", clase: "bg-slate-100 text-slate-700" },
  confirmado: { texto: "Confirmado", clase: "bg-blue-100 text-blue-700" },
  en_produccion: { texto: "En producción", clase: "bg-amber-100 text-amber-800" },
  listo: { texto: "Listo para entregar", clase: "bg-emerald-100 text-emerald-700" },
  entregado: { texto: "Entregado", clase: "bg-gray-100 text-gray-700" },
  facturado: { texto: "Facturado", clase: "bg-purple-100 text-purple-700" },
  anulado: { texto: "Anulado", clase: "bg-red-100 text-red-700" },
};

const SIGUIENTE_ESTADO = {
  cotizado: { estado: "confirmado", etiqueta: "Confirmar pedido" },
  confirmado: { estado: "en_produccion", etiqueta: "Enviar a producción" },
  en_produccion: { estado: "listo", etiqueta: "Marcar listo" },
  listo: { estado: "entregado", etiqueta: "Marcar entregado" },
};

function formatUsd(value) {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  return Number.isFinite(num)
    ? `$ ${num.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : "—";
}

function formatBs(value) {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  return Number.isFinite(num)
    ? `Bs. ${num.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : "—";
}

/**
 * Tarjeta visual de un pedido abierto dentro del tablero Kanban.
 *
 * @param {Object} props - Propiedades del componente.
 * @param {Object} props.pedido - Datos del pedido en formato snake_case.
 * @param {Function} [props.onCambiarEstado] - Callback al presionar el boton de transicion.
 * @param {Function} [props.onAvanzarEtapa] - Callback al avanzar la etapa de produccion.
 * @returns {JSX.Element} Tarjeta con resumen del pedido, etapas y acciones.
 */
export function PedidoCard({ pedido, onCambiarEstado, onAvanzarEtapa }) {
  const infoEstado = ETIQUETAS_ESTADO[pedido.estado] || {
    texto: pedido.estado,
    clase: "bg-gray-100 text-gray-700",
  };

  const accionSiguiente = SIGUIENTE_ESTADO[pedido.estado];

  return (
    <article className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-gray-900">#{pedido.codigo}</span>
        <span className="text-xs text-gray-500">Entrega {pedido.fecha_entrega}</span>
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2">
        <h4 className="font-semibold text-gray-800">{pedido.cliente_nombre}</h4>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${infoEstado.clase}`}>
          {infoEstado.texto}
        </span>
      </div>

      <p className="mt-1 text-xs text-gray-600">{pedido.resumen_productos}</p>

      {pedido.estado === "en_produccion" && (
        <div className="mt-3 border-t border-gray-100 pt-2.5">
          <p className="mb-1.5 text-[11px] font-medium text-gray-500">Etapa de producción:</p>
          <EtapasProduccion etapa_actual={pedido.etapa_produccion || "diseno"} />
          {pedido.etapa_produccion !== "planchado" && onAvanzarEtapa && (
            <button
              type="button"
              onClick={() => onAvanzarEtapa(pedido.id)}
              className="mt-2 w-full rounded-lg border border-purple-200 bg-purple-50 py-1 text-[11px] font-semibold text-purple-800 transition hover:bg-purple-100"
            >
              → Avanzar etapa
            </button>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5">
        <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
          {pedido.tipo_pago}
        </span>
        <div className="text-right">
          <p className="text-sm font-bold text-gray-900">
            {formatUsd(pedido.monto_total_usd)}
          </p>
          <p className="text-[11px] text-gray-500">
            {formatBs(pedido.monto_total_bs)}
          </p>
        </div>
      </div>

      {accionSiguiente && onCambiarEstado && (
        <button
          type="button"
          onClick={() => onCambiarEstado(pedido.id, accionSiguiente.estado)}
          className="mt-3 w-full rounded-lg border border-gray-300 bg-white py-1.5 text-xs font-semibold text-gray-800 transition hover:bg-gray-50"
        >
          ✓ {accionSiguiente.etiqueta}
        </button>
      )}
    </article>
  );
}

export default PedidoCard;