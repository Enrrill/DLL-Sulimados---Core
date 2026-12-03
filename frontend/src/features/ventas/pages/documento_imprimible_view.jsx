import React, { useState } from 'react';
import { PedidoVenta } from '../models/PedidoVentaModel';

/**
 * Formatea un monto con su moneda principal y agrega referencia si hay tasa de cambio.
 * @param {number} amount - Monto numerico a formatear.
 * @param {'USD'|'BS'} currency - Moneda del pedido.
 * @param {number} exchangeRate - Tasa de cambio del dia (si esta disponible).
 * @returns {string} Cadena formateada para visualizacion e impresion.
 */
function formatDocumentoMonto(amount, currency, exchangeRate) {
  const safeAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const baseText = `${currency} ${safeAmount.toFixed(2)}`;
  const rate = Number(exchangeRate);

  if (!Number.isFinite(rate) || rate <= 0) {
    return baseText;
  }

  if (currency === 'USD') {
    return `${baseText} (BS ${(safeAmount * rate).toFixed(2)})`;
  }

  if (currency === 'BS') {
    return `${baseText} (USD ${(safeAmount / rate).toFixed(2)})`;
  }

  return baseText;
}

/**
 * Vista imprimible para Factura propia y Hoja de produccion / Nota de entrega.
 * @param {Object} props - Propiedades del componente.
 * @param {Object|null} [props.pedido_data=null] - Datos del pedido a renderizar.
 * @param {'factura'|'produccion'} [props.tipo_documento_inicial='factura'] - Tipo de documento inicial.
 * @param {number} [props.tasa_cambio=0] - Tasa de cambio vigente si esta disponible.
 * @param {Function} [props.on_cerrar] - Callback opcional para cerrar o regresar de la vista.
 * @returns {JSX.Element} Componente imprimible formateado con estilos print.
 */
export default function DocumentoImprimibleView({
  pedido_data = null,
  tipo_documento_inicial = 'factura',
  tasa_cambio = 0,
  on_cerrar
}) {
  const [tipo_documento, setTipoDocumento] = useState(
    tipo_documento_inicial === 'produccion' ? 'produccion' : 'factura'
  );

  const pedido_model = new PedidoVenta(pedido_data || {});
  const monto_total = pedido_model.calculateTotal();
  const saldo_pendiente = pedido_model.calculatePendingBalance();
  const es_factura = tipo_documento === 'factura';

  /**
   * Abre el dialogo de impresion del navegador aplicando las reglas print.
   * @returns {void}
   */
  const handleImprimir = () => {
    window.print();
  };

  return (
    <section className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 print:hidden">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTipoDocumento('factura')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              es_factura
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Factura propia
          </button>
          <button
            type="button"
            onClick={() => setTipoDocumento('produccion')}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              !es_factura
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Hoja de produccion / Nota de entrega
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleImprimir}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Imprimir
          </button>
          {typeof on_cerrar === 'function' && (
            <button
              type="button"
              onClick={on_cerrar}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Volver
            </button>
          )}
        </div>
      </div>

      <header className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-700 print:text-slate-700">
            {es_factura ? 'Comprobante interno de venta' : 'Orden operativa de produccion y entrega'}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {es_factura ? 'Factura Propia' : 'Hoja de Produccion / Nota de Entrega'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Codigo de pedido:{' '}
            <span className="font-semibold text-slate-900">{pedido_model.codigo_pedido}</span>
          </p>
        </div>

        <div className="space-y-1 text-sm sm:text-right">
          <p className="text-slate-600">
            Estado:{' '}
            <span className="font-semibold uppercase text-slate-900">{pedido_model.estado}</span>
          </p>
          <p className="text-slate-600">
            Fecha de entrega:{' '}
            <span className="font-semibold text-slate-900">
              {pedido_model.fecha_entrega || 'Por confirmar'}
            </span>
          </p>
          <p className="text-slate-600">
            Moneda: <span className="font-semibold text-slate-900">{pedido_model.moneda}</span>
          </p>
        </div>
      </header>

      <div className="my-5 grid grid-cols-1 gap-4 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-3 print:rounded-none print:bg-transparent print:p-0">
        <div>
          <span className="block text-xs font-medium text-slate-500">Cliente</span>
          <span className="font-semibold text-slate-900">
            {pedido_model.cliente_nombre || 'No especificado'}
          </span>
        </div>
        <div>
          <span className="block text-xs font-medium text-slate-500">Documento (CI / RIF)</span>
          <span className="font-semibold text-slate-900">
            {pedido_model.cliente_documento || 'No especificado'}
          </span>
        </div>
        <div>
          <span className="block text-xs font-medium text-slate-500">Telefono</span>
          <span className="font-semibold text-slate-900">
            {pedido_model.cliente_telefono || 'No registrado'}
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-300 bg-slate-100 text-slate-700 print:bg-transparent">
              <th className="p-2.5 font-semibold">Producto / Servicio</th>
              <th className="p-2.5 font-semibold">Medida / Talla</th>
              <th className="p-2.5 text-right font-semibold">Cantidad</th>
              {es_factura && (
                <>
                  <th className="p-2.5 text-right font-semibold">Precio unitario</th>
                  <th className="p-2.5 text-right font-semibold">Subtotal</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {pedido_model.lineas_pedido.map((linea, idx) => (
              <tr key={idx} className="border-b border-slate-200">
                <td className="p-2.5 font-medium text-slate-900">
                  {linea.producto_nombre || 'Sin descripcion'}
                </td>
                <td className="p-2.5 text-slate-700">{linea.medida_talla}</td>
                <td className="p-2.5 text-right font-medium text-slate-900">{linea.cantidad}</td>
                {es_factura && (
                  <>
                    <td className="p-2.5 text-right text-slate-700">
                      {formatDocumentoMonto(linea.precio_unitario, pedido_model.moneda, tasa_cambio)}
                    </td>
                    <td className="p-2.5 text-right font-semibold text-slate-900">
                      {formatDocumentoMonto(
                        linea.calculateSubtotal(),
                        pedido_model.moneda,
                        tasa_cambio
                      )}
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <footer className="mt-6 flex flex-col justify-between gap-6 sm:flex-row">
        <div className="max-w-md space-y-2 text-sm text-slate-600">
          <div>
            <p className="font-semibold text-slate-800">Observaciones:</p>
            <p>{pedido_model.observaciones || 'Sin observaciones.'}</p>
          </div>

          {pedido_model.estado === 'anulado' && pedido_model.motivo_anulacion && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 print:border-slate-300 print:bg-transparent print:text-slate-900">
              <span className="font-semibold">Motivo de anulacion:</span>{' '}
              {pedido_model.motivo_anulacion}
            </div>
          )}
        </div>

        {es_factura && (
          <div className="min-w-72 space-y-1.5 rounded-lg bg-slate-50 p-4 text-sm print:rounded-none print:bg-transparent print:p-0">
            <div className="flex justify-between gap-4">
              <span className="text-slate-600">Monto total:</span>
              <span className="font-semibold text-slate-900">
                {formatDocumentoMonto(monto_total, pedido_model.moneda, tasa_cambio)}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-600">Adelanto ({pedido_model.tipo_cobro}):</span>
              <span className="font-medium text-slate-800">
                {formatDocumentoMonto(pedido_model.adelanto, pedido_model.moneda, tasa_cambio)}
              </span>
            </div>
            <div className="flex justify-between gap-4 border-t border-slate-300 pt-1.5">
              <span className="font-medium text-slate-700">Saldo pendiente:</span>
              <span className="font-bold text-indigo-700 print:text-slate-900">
                {formatDocumentoMonto(saldo_pendiente, pedido_model.moneda, tasa_cambio)}
              </span>
            </div>
          </div>
        )}
      </footer>
    </section>
  );
}
