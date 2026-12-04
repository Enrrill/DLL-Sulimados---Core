import React, { useState } from 'react';
import { LineaPedido, PedidoVenta } from '../models/PedidoVentaModel';

/**
 * Formatea un monto en su moneda principal y muestra su equivalente si hay tasa de cambio.
 * @param {number} amount - Monto numerico a formatear.
 * @param {'USD'|'BS'} currency - Moneda del pedido.
 * @param {number} exchangeRate - Tasa de cambio del dia (si esta disponible).
 * @returns {string} Texto formateado para visualizacion.
 */
function formatAmountWithRate(amount, currency, exchangeRate) {
  const safeAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const formattedMain = `${currency} ${safeAmount.toFixed(2)}`;
  const rate = Number(exchangeRate);

  if (!Number.isFinite(rate) || rate <= 0) {
    return formattedMain;
  }

  if (currency === 'USD') {
    return `${formattedMain} (BS ${(safeAmount * rate).toFixed(2)})`;
  }

  if (currency === 'BS') {
    return `${formattedMain} (USD ${(safeAmount / rate).toFixed(2)})`;
  }

  return formattedMain;
}

/**
 * Modal para crear o editar pedidos de venta aplicando las reglas del dominio POO.
 * @param {Object} props - Propiedades del componente.
 * @param {boolean} props.is_open - Indica si el modal se encuentra abierto.
 * @param {Function} props.on_close - Funcion para cerrar el modal.
 * @param {Function} props.on_save - Funcion que recibe el payload validado del pedido al guardar.
 * @param {Object|null} [props.pedido_inicial=null] - Datos del pedido existente cuando se edita.
 * @param {number} [props.tasa_cambio=0] - Tasa de cambio vigente si proviene del sistema.
 * @returns {JSX.Element|null} Elemento JSX del modal o null si esta cerrado.
 */
export default function ModalPedidoForm({
  is_open,
  on_close,
  on_save,
  pedido_inicial = null,
  tasa_cambio = 0
}) {
  const [prev_open, setPrevOpen] = useState(is_open);
  const [prev_inicial, setPrevInicial] = useState(pedido_inicial);
  const [pedido_model, setPedidoModel] = useState(
    () => new PedidoVenta(pedido_inicial || {})
  );
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [error_guardado, setErrorGuardado] = useState('');

  if (is_open && (!prev_open || prev_inicial !== pedido_inicial)) {
    setPrevOpen(is_open);
    setPrevInicial(pedido_inicial);
    setPedidoModel(new PedidoVenta(pedido_inicial || {}));
    setErrores({});
    setGuardando(false);
    setErrorGuardado('');
  } else if (!is_open && prev_open) {
    setPrevOpen(false);
  }

  if (!is_open) {
    return null;
  }

  /**
   * Reconstruye la instancia de PedidoVenta aplicando un cambio en snake_case.
   * @param {Object} patch - Campos modificados del pedido.
   * @returns {void}
   */
  const syncPedidoModel = (patch) => {
    const currentPayload = pedido_model.toPayload();
    setPedidoModel(new PedidoVenta({ ...currentPayload, ...patch }));
    setErrorGuardado('');
  };

  /**
   * Actualiza un campo principal del pedido.
   * @param {string} field - Nombre del campo en snake_case.
   * @param {any} value - Nuevo valor del campo.
   * @returns {void}
   */
  const handleFieldChange = (field, value) => {
    syncPedidoModel({ [field]: value });
  };

  /**
   * Actualiza un campo dentro de una linea de producto o servicio.
   * @param {number} index - Indice de la linea.
   * @param {string} field - Campo de la linea en snake_case.
   * @param {any} value - Nuevo valor del campo.
   * @returns {void}
   */
  const handleLineChange = (index, field, value) => {
    const updatedLines = pedido_model.lineas_pedido.map((line, idx) => {
      if (idx !== index) {
        return line.toPayload();
      }
      return {
        ...line.toPayload(),
        [field]: value
      };
    });

    syncPedidoModel({ lineas_pedido: updatedLines });
  };

  /**
   * Agrega una nueva linea de producto o servicio al pedido.
   * @returns {void}
   */
  const handleAddLine = () => {
    const updatedLines = [
      ...pedido_model.lineas_pedido.map((line) => line.toPayload()),
      new LineaPedido().toPayload()
    ];
    syncPedidoModel({ lineas_pedido: updatedLines });
  };

  /**
   * Elimina una linea del pedido conservando al menos una linea.
   * @param {number} index - Indice de la linea a eliminar.
   * @returns {void}
   */
  const handleRemoveLine = (index) => {
    if (pedido_model.lineas_pedido.length <= 1) {
      return;
    }

    const updatedLines = pedido_model.lineas_pedido
      .filter((_, idx) => idx !== index)
      .map((line) => line.toPayload());

    syncPedidoModel({ lineas_pedido: updatedLines });
  };

  /**
   * Valida los datos con PedidoVenta.validate() y ejecuta el guardado si todo es correcto.
   * @param {React.FormEvent<HTMLFormElement>} event - Evento submit del formulario.
   * @returns {Promise<void>}
   */
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (guardando) {
      return;
    }

    const validation = pedido_model.validate();
    setErrores(validation.errors || {});

    if (!validation.isValid) {
      setErrorGuardado('Revise los campos marcados antes de guardar el pedido.');
      return;
    }

    try {
      setGuardando(true);
      setErrorGuardado('');
      const payload = pedido_model.toPayload();

      if (typeof on_save === 'function') {
        await on_save(payload);
      }

      on_close();
    } catch (err) {
      setErrorGuardado(
        err instanceof Error && err.message
          ? err.message
          : 'No se pudo guardar el pedido. Intente nuevamente.'
      );
    } finally {
      setGuardando(false);
    }
  };

  const es_edicion = Boolean(pedido_inicial && (pedido_inicial.id || pedido_inicial.codigo_pedido));
  const monto_total = pedido_model.calculateTotal();
  const saldo_pendiente = pedido_model.calculatePendingBalance();
  const line_errors = Array.isArray(errores.lineas_pedido) ? errores.lineas_pedido : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="my-8 w-full max-w-4xl rounded-xl bg-white p-6 text-slate-900 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {es_edicion ? `Editar Pedido (${pedido_model.codigo_pedido})` : '+ Nuevo Pedido'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Codigo de pedido: {pedido_model.codigo_pedido}
            </p>
          </div>
          <button
            type="button"
            onClick={on_close}
            disabled={guardando}
            className="rounded-lg px-2.5 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
            aria-label="Cerrar modal"
          >
            X
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-6" noValidate>
          {error_guardado && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
              {error_guardado}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="cliente_nombre" className="block text-sm font-medium text-slate-700">
                Cliente *
              </label>
              <input
                id="cliente_nombre"
                name="cliente_nombre"
                type="text"
                value={pedido_model.cliente_nombre}
                onChange={(e) => handleFieldChange('cliente_nombre', e.target.value)}
                placeholder="Nombre o razon social"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              {errores.cliente_nombre && (
                <p className="mt-1 text-xs font-medium text-red-600">{errores.cliente_nombre}</p>
              )}
            </div>

            <div>
              <label htmlFor="cliente_documento" className="block text-sm font-medium text-slate-700">
                Documento (CI / RIF) *
              </label>
              <input
                id="cliente_documento"
                name="cliente_documento"
                type="text"
                value={pedido_model.cliente_documento}
                onChange={(e) => handleFieldChange('cliente_documento', e.target.value)}
                placeholder="V-12345678 o J-123456789"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              {errores.cliente_documento && (
                <p className="mt-1 text-xs font-medium text-red-600">{errores.cliente_documento}</p>
              )}
            </div>

            <div>
              <label htmlFor="cliente_telefono" className="block text-sm font-medium text-slate-700">
                Telefono
              </label>
              <input
                id="cliente_telefono"
                name="cliente_telefono"
                type="text"
                value={pedido_model.cliente_telefono}
                onChange={(e) => handleFieldChange('cliente_telefono', e.target.value)}
                placeholder="0412-0000000"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="fecha_entrega" className="block text-sm font-medium text-slate-700">
                Fecha de entrega *
              </label>
              <input
                id="fecha_entrega"
                name="fecha_entrega"
                type="date"
                value={pedido_model.fecha_entrega}
                onChange={(e) => handleFieldChange('fecha_entrega', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              {errores.fecha_entrega && (
                <p className="mt-1 text-xs font-medium text-red-600">{errores.fecha_entrega}</p>
              )}
            </div>

            <div>
              <label htmlFor="moneda" className="block text-sm font-medium text-slate-700">
                Moneda *
              </label>
              <select
                id="moneda"
                name="moneda"
                value={pedido_model.moneda}
                onChange={(e) => handleFieldChange('moneda', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                {PedidoVenta.VALID_CURRENCIES.map((curr) => (
                  <option key={curr} value={curr}>
                    {curr}
                  </option>
                ))}
              </select>
              {errores.moneda && (
                <p className="mt-1 text-xs font-medium text-red-600">{errores.moneda}</p>
              )}
            </div>

            <div>
              <label htmlFor="tipo_cobro" className="block text-sm font-medium text-slate-700">
                Tipo de cobro *
              </label>
              <select
                id="tipo_cobro"
                name="tipo_cobro"
                value={pedido_model.tipo_cobro}
                onChange={(e) => handleFieldChange('tipo_cobro', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                <option value="abono">Abono / Adelanto</option>
                <option value="contado">Contado</option>
              </select>
              {errores.tipo_cobro && (
                <p className="mt-1 text-xs font-medium text-red-600">{errores.tipo_cobro}</p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">
                Lineas de producto o servicio
              </h3>
              <button
                type="button"
                onClick={handleAddLine}
                className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                + Agregar linea
              </button>
            </div>

            {pedido_model.lineas_pedido.map((line, index) => {
              const errLine = line_errors[index] || {};
              const lineSubtotal = line.calculateSubtotal();

              return (
                <div
                  key={index}
                  className="grid grid-cols-1 items-start gap-3 rounded-lg border border-slate-200 p-3 md:grid-cols-12"
                >
                  <div className="md:col-span-4">
                    <label
                      htmlFor={`producto_nombre_${index}`}
                      className="block text-xs font-medium text-slate-600"
                    >
                      Producto / Servicio *
                    </label>
                    <input
                      id={`producto_nombre_${index}`}
                      type="text"
                      value={line.producto_nombre}
                      onChange={(e) => handleLineChange(index, 'producto_nombre', e.target.value)}
                      placeholder="Ej. Franela sublimada"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    {errLine.producto_nombre && (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {errLine.producto_nombre}
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label
                      htmlFor={`medida_talla_${index}`}
                      className="block text-xs font-medium text-slate-600"
                    >
                      Medida / Talla *
                    </label>
                    <input
                      id={`medida_talla_${index}`}
                      type="text"
                      value={line.medida_talla}
                      onChange={(e) => handleLineChange(index, 'medida_talla', e.target.value)}
                      placeholder="M / 11oz"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    {errLine.medida_talla && (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {errLine.medida_talla}
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label
                      htmlFor={`cantidad_${index}`}
                      className="block text-xs font-medium text-slate-600"
                    >
                      Cantidad *
                    </label>
                    <input
                      id={`cantidad_${index}`}
                      type="number"
                      min="1"
                      step="1"
                      value={line.cantidad}
                      onChange={(e) => handleLineChange(index, 'cantidad', e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    {errLine.cantidad && (
                      <p className="mt-1 text-xs font-medium text-red-600">{errLine.cantidad}</p>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label
                      htmlFor={`precio_unitario_${index}`}
                      className="block text-xs font-medium text-slate-600"
                    >
                      Precio unitario *
                    </label>
                    <input
                      id={`precio_unitario_${index}`}
                      type="number"
                      min="0"
                      step="0.01"
                      value={line.precio_unitario}
                      onChange={(e) => handleLineChange(index, 'precio_unitario', e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                    {errLine.precio_unitario && (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        {errLine.precio_unitario}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-end justify-between md:col-span-2">
                    <span className="text-xs font-medium text-slate-500">Subtotal</span>
                    <span className="mt-1 text-sm font-semibold text-slate-900">
                      {pedido_model.moneda} {lineSubtotal.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(index)}
                      disabled={pedido_model.lineas_pedido.length <= 1}
                      className="mt-2 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 md:grid-cols-3">
            <div>
              <label htmlFor="estado" className="block text-sm font-medium text-slate-700">
                Estado del pedido
              </label>
              <select
                id="estado"
                name="estado"
                value={pedido_model.estado}
                onChange={(e) => handleFieldChange('estado', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                {PedidoVenta.OFFICIAL_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>

              {pedido_model.estado === 'anulado' && (
                <div className="mt-3">
                  <label
                    htmlFor="motivo_anulacion"
                    className="block text-xs font-semibold text-red-700"
                  >
                    Motivo de anulacion *
                  </label>
                  <input
                    id="motivo_anulacion"
                    name="motivo_anulacion"
                    type="text"
                    value={pedido_model.motivo_anulacion}
                    onChange={(e) => handleFieldChange('motivo_anulacion', e.target.value)}
                    placeholder="Indique el motivo de anulacion"
                    className="mt-1 w-full rounded-lg border border-red-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-red-500 focus:outline-none"
                  />
                  {errores.motivo_anulacion && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {errores.motivo_anulacion}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="adelanto" className="block text-sm font-medium text-slate-700">
                Adelanto ({pedido_model.moneda})
              </label>
              <input
                id="adelanto"
                name="adelanto"
                type="number"
                min="0"
                step="0.01"
                value={pedido_model.adelanto}
                onChange={(e) => handleFieldChange('adelanto', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              {errores.adelanto && (
                <p className="mt-1 text-xs font-medium text-red-600">{errores.adelanto}</p>
              )}
            </div>

            <div className="  flex flex-col justify-center space-y-1 text-right text-sm">
              <div className="text-slate-600">
                Monto total:{' '}
                <span className="font-semibold text-slate-900">
                  {formatAmountWithRate(monto_total, pedido_model.moneda, tasa_cambio)}
                </span>
              </div>
              <div className="text-slate-600">
                Saldo pendiente:{' '}
                <span className="font-bold text-indigo-700">
                  {formatAmountWithRate(saldo_pendiente, pedido_model.moneda, tasa_cambio)}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="observaciones" className="block text-sm font-medium text-slate-700">
              Observaciones
            </label>
            <textarea
              id="observaciones"
              name="observaciones"
              rows="2"
              value={pedido_model.observaciones}
              onChange={(e) => handleFieldChange('observaciones', e.target.value)}
              placeholder="Detalles de impresion, diseno o entrega"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={on_close}
              disabled={guardando}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {guardando
                ? 'Guardando...'
                : es_edicion
                  ? 'Guardar cambios'
                  : 'Crear pedido'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}