import React, { useState } from 'react';
import ModalPedidoForm from '../components/model_pedido_form';
import DocumentoImprimibleView from './documento_imprimible_view';

/**
 * Contenedor de integracion para probar el flujo de crear/editar pedidos y ver documentos imprimibles.
 * @returns {JSX.Element} Vista de prueba y conexion de los componentes de pedidos.
 */
export default function ventasmodulodemo() {
  const [pedidos_lista, setPedidosLista] = useState([]);
  const [modal_abierto, setModalAbierto] = useState(false);
  const [pedido_en_edicion, setPedidoEnEdicion] = useState(null);
  const [pedido_documento, setPedidoDocumento] = useState(null);
  const [tipo_documento, setTipoDocumento] = useState('factura');

  /**
   * Abre el modal en modo creacion de nuevo pedido.
   * @returns {void}
   */
  const handleAbrirNuevoPedido = () => {
    setPedidoEnEdicion(null);
    setModalAbierto(true);
  };

  /**
   * Abre el modal en modo edicion con los datos de un pedido existente.
   * @param {Object} pedido_item - Pedido seleccionado.
   * @returns {void}
   */
  const handleEditarPedido = (pedido_item) => {
    setPedidoEnEdicion(pedido_item);
    setModalAbierto(true);
  };

  /**
   * Guarda un pedido nuevo o actualiza uno existente en la lista local.
   * @param {Object} payload - Objeto serializado en snake_case desde PedidoVenta.toPayload().
   * @returns {void}
   */
  const handleGuardarPedido = (payload) => {
    const registro_con_id = {
      ...payload,
      id: payload.id || `LOCAL-${Date.now()}`
    };

    setPedidosLista((prev) => {
      const existe = prev.some(
        (item) =>
          (payload.id && item.id === payload.id) ||
          item.codigo_pedido === registro_con_id.codigo_pedido
      );

      if (existe) {
        return prev.map((item) =>
          (payload.id && item.id === payload.id) ||
          item.codigo_pedido === registro_con_id.codigo_pedido
            ? registro_con_id
            : item
        );
      }

      return [registro_con_id, ...prev];
    });
  };

  /**
   * Abre la vista imprimible para el pedido seleccionado.
   * @param {Object} pedido_item - Pedido a imprimir.
   * @param {'factura'|'produccion'} doc_type - Tipo de documento a mostrar.
   * @returns {void}
   */
  const handleAbrirDocumento = (pedido_item, doc_type = 'factura') => {
    setPedidoDocumento(pedido_item);
    setTipoDocumento(doc_type);
  };

  if (pedido_documento) {
    return (
      <div className="min-h-screen bg-slate-100 p-4 md:p-8 print:bg-white print:p-0">
        <DocumentoImprimibleView
          pedido_data={pedido_documento}
          tipo_documento_inicial={tipo_documento}
          on_cerrar={() => setPedidoDocumento(null)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Gestion de Pedidos</h1>
          <p className="text-sm text-slate-500">
            Crea, edita, valida e imprime facturas o notas de entrega
          </p>
        </div>

        <button
          type="button"
          onClick={handleAbrirNuevoPedido}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          + Nuevo pedido
        </button>
      </div>

      {pedidos_lista.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            Aun no has registrado pedidos en esta sesion.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Haz clic en &quot;+ Nuevo pedido&quot; para probar el formulario, validaciones y totales.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {pedidos_lista.map((pedido) => (
            <div
              key={pedido.id || pedido.codigo_pedido}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-indigo-700">{pedido.codigo_pedido}</span>
                  <h2 className="text-base font-bold text-slate-900">{pedido.cliente_nombre}</h2>
                  <p className="text-xs text-slate-500">
                    Documento: {pedido.cliente_documento} | Estado: {pedido.estado}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-bold text-slate-900">
                    {pedido.moneda} {Number(pedido.monto_total || 0).toFixed(2)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Saldo: {pedido.moneda} {Number(pedido.saldo_pendiente || 0).toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => handleEditarPedido(pedido)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => handleAbrirDocumento(pedido, 'factura')}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Factura propia
                </button>
                <button
                  type="button"
                  onClick={() => handleAbrirDocumento(pedido, 'produccion')}
                  className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Hoja produccion / Nota
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalPedidoForm
        is_open={modal_abierto}
        on_close={() => setModalAbierto(false)}
        on_save={handleGuardarPedido}
        pedido_inicial={pedido_en_edicion}
      />
    </div>
  );
}