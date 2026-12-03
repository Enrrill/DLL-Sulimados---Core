import { TASA_CAMBIO_DEFAULT } from "../api/pedidosApi";

const ESTILOS_ESTADO = {
  cotizado: { texto: "Cotizado", clase: "bg-slate-100 text-slate-700" },
  confirmado: { texto: "Confirmado", clase: "bg-blue-100 text-blue-700" },
  en_produccion: { texto: "En producción", clase: "bg-amber-100 text-amber-800" },
  listo: { texto: "Listo", clase: "bg-emerald-100 text-emerald-700" },
  entregado: { texto: "Entregado", clase: "bg-teal-100 text-teal-800" },
  facturado: { texto: "Facturado", clase: "bg-purple-100 text-purple-700" },
  anulado: { texto: "Anulado", clase: "bg-red-100 text-red-700" },
};

/**
 * Formatea un monto numerico a bolivares usando la tasa del dia.
 *
 * @param {number} amountUsd - Monto base en dolares (USD).
 * @param {number} exchangeRate - Tasa de cambio vigente (Bs. por USD).
 * @returns {string} Monto formateado en bolivares.
 */
function formatBsAmount(amountUsd, exchangeRate) {
  const totalBs = Number(amountUsd || 0) * Number(exchangeRate || 1);
  return totalBs.toLocaleString("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Construye la lista de productos asociados a la venta para la tabla de detalle.
 *
 * @param {Object} sale - Objeto con los datos de la venta seleccionada.
 * @returns {Array<Object>} Arreglo normalizado de lineas de productos.
 */
function buildSaleLines(sale) {
  if (Array.isArray(sale.lineas) && sale.lineas.length > 0) {
    return sale.lineas;
  }

  return [
    {
      id: 1,
      descripcion: sale.resumen_productos || "Servicio de sublimación personalizado",
      cantidad: 1,
      precio_unitario_usd: Number(sale.monto_total_usd || 0),
      subtotal_usd: Number(sale.monto_total_usd || 0),
    },
  ];
}

/**
 * Modal de detalle financiero y operativo de una venta o pedido registrado.
 *
 * @param {Object} props - Propiedades del componente.
 * @param {Object|null} props.venta - Registro de venta seleccionado para visualizar.
 * @param {number} [props.tasa_cambio=TASA_CAMBIO_DEFAULT] - Tasa del dia para conversion USD/Bs.
 * @param {Function} props.onClose - Funcion para cerrar el modal.
 * @returns {JSX.Element|null} Ventana modal con desglose completo o null si esta cerrada.
 */
export function VentaDetalleModal({
  venta,
  tasa_cambio = TASA_CAMBIO_DEFAULT,
  onClose,
}) {
  if (!venta) return null;

  const estadoInfo = ESTILOS_ESTADO[venta.estado] || {
    texto: venta.estado,
    clase: "bg-gray-100 text-gray-700",
  };

  const lineas = buildSaleLines(venta);
  const totalUsd = Number(venta.monto_total_usd || 0);
  const adelantoUsd = Number(venta.adelanto_usd || 0);
  const saldoUsd = Number(venta.saldo_pendiente_usd || 0);

  /**
   * Dispara la ventana de impresion del navegador para generar comprobante.
   *
   * @returns {void}
   */
  const handlePrintDocument = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-detalle-titulo"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
        {/* Cabecera del modal */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h3
                id="modal-detalle-titulo"
                className="text-xl font-bold text-gray-900"
              >
                Detalle de Venta #{venta.codigo}
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${estadoInfo.clase}`}
              >
                {estadoInfo.texto}
              </span>
            </div>
            <p className="mt-1 text-xs text-gray-500">
              Fecha de registro: {venta.fecha_creacion || "Sin fecha"} · Entrega:{" "}
              {venta.fecha_entrega || "N/A"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
            aria-label="Cerrar detalle"
          >
            ✕
          </button>
        </div>

        {/* Alerta si el pedido fue anulado */}
        {venta.estado === "anulado" && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <span className="font-semibold">Motivo de anulación: </span>
            {venta.motivo_anulacion || "No especificado"}
          </div>
        )}

        {/* Informacion del cliente y pago */}
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-gray-50 p-4 sm:grid-cols-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
              Cliente
            </p>
            <p className="mt-0.5 text-sm font-semibold text-gray-900">
              {venta.cliente_nombre}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
              Teléfono
            </p>
            <p className="mt-0.5 text-sm font-medium text-gray-700">
              {venta.cliente_telefono || "No registrado"}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
              Modalidad de pago
            </p>
            <p className="mt-0.5 text-sm font-semibold text-purple-700">
              {venta.tipo_pago || "Contado"}
            </p>
          </div>
        </div>

        {/* Tabla de productos asociados */}
        <div className="mt-5">
          <h4 className="mb-2 text-sm font-semibold text-gray-800">
            Productos / Servicios asociados
          </h4>
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-600">
                <tr>
                  <th className="px-3.5 py-2.5">Descripción</th>
                  <th className="px-3.5 py-2.5 text-center">Cant.</th>
                  <th className="px-3.5 py-2.5 text-right">Precio Unit.</th>
                  <th className="px-3.5 py-2.5 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {lineas.map((item, index) => {
                  const precioUnit = Number(item.precio_unitario_usd || 0);
                  const subtotal = Number(
                    item.subtotal_usd ?? precioUnit * Number(item.cantidad || 1)
                  );
                  return (
                    <tr key={item.id || index}>
                      <td className="px-3.5 py-2.5 font-medium text-gray-800">
                        {item.descripcion || item.nombre}
                      </td>
                      <td className="px-3.5 py-2.5 text-center text-gray-600">
                        {item.cantidad}
                      </td>
                      <td className="px-3.5 py-2.5 text-right text-gray-600">
                        $ {precioUnit.toFixed(2)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-semibold text-gray-900">
                        <div>$ {subtotal.toFixed(2)}</div>
                        <div className="text-[11px] font-normal text-gray-500">
                          {formatBsAmount(subtotal, tasa_cambio)} Bs.
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Desglose financiero en doble moneda */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-gray-200 p-3.5">
            <p className="text-xs font-medium text-gray-500">Monto Total</p>
            <p className="mt-1 text-lg font-bold text-gray-900">
              $ {totalUsd.toFixed(2)}
            </p>
            <p className="text-xs text-gray-500">
              {formatBsAmount(totalUsd, tasa_cambio)} Bs.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
            <p className="text-xs font-medium text-emerald-700">
              Adelanto Recibido
            </p>
            <p className="mt-1 text-lg font-bold text-emerald-800">
              $ {adelantoUsd.toFixed(2)}
            </p>
            <p className="text-xs text-emerald-700">
              {formatBsAmount(adelantoUsd, tasa_cambio)} Bs.
            </p>
          </div>

          <div
            className={`rounded-xl border p-3.5 ${
              saldoUsd > 0
                ? "border-amber-200 bg-amber-50/60"
                : "border-gray-200 bg-gray-50"
            }`}
          >
            <p
              className={`text-xs font-medium ${
                saldoUsd > 0 ? "text-amber-800" : "text-gray-500"
              }`}
            >
              Saldo Pendiente
            </p>
            <p
              className={`mt-1 text-lg font-bold ${
                saldoUsd > 0 ? "text-amber-900" : "text-gray-800"
              }`}
            >
              $ {saldoUsd.toFixed(2)}
            </p>
            <p
              className={`text-xs ${
                saldoUsd > 0 ? "text-amber-700" : "text-gray-500"
              }`}
            >
              {formatBsAmount(saldoUsd, tasa_cambio)} Bs.
            </p>
          </div>
        </div>

        {/* Pie del modal con tasa aplicada y acciones */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
          <span className="text-xs text-gray-400">
            Tasa aplicada: {Number(tasa_cambio).toFixed(2)} Bs./USD
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrintDocument}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              Imprimir comprobante
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-purple-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-purple-800"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default VentaDetalleModal;