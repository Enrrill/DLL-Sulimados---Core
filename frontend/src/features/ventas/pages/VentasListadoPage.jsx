import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { obtenerVentas } from "../api/pedidosApi";
import { VentaDetalleModal } from "../components/VentaDetalleModal";

const ESTADOS_VENTA = [
  { value: "todos", label: "Todos los estados" },
  { value: "facturado", label: "Facturado" },
  { value: "entregado", label: "Entregado" },
  { value: "anulado", label: "Anulado" },
  { value: "listo", label: "Listo" },
  { value: "en_produccion", label: "En producción" },
  { value: "confirmado", label: "Confirmado" },
  { value: "cotizado", label: "Cotizado" },
];

const BADGES_ESTADO = {
  cotizado: { texto: "Cotizado", clase: "bg-slate-100 text-slate-700" },
  confirmado: { texto: "Confirmado", clase: "bg-blue-100 text-blue-700" },
  en_produccion: { texto: "En producción", clase: "bg-amber-100 text-amber-800" },
  listo: { texto: "Listo", clase: "bg-emerald-100 text-emerald-700" },
  entregado: { texto: "Entregado", clase: "bg-teal-100 text-teal-800" },
  facturado: { texto: "Facturado", clase: "bg-purple-100 text-purple-700" },
  anulado: { texto: "Anulado", clase: "bg-red-100 text-red-700" },
};

/**
 * Formatea un monto en USD recibido desde la API o devuelve "—" si no llega.
 *
 * @param {number|string|null|undefined} amountUsd - Monto en dolares.
 * @returns {string} Cadena formateada en dolares (ej. "$50.00") o "—".
 */
function formatUsd(amountUsd) {
  if (amountUsd === null || amountUsd === undefined || amountUsd === "") {
    return "—";
  }
  const value = Number(amountUsd);
  if (!Number.isFinite(value)) return "—";
  return `$${value.toFixed(2)}`;
}

/**
 * Formatea un monto en bolivares recibido desde la API o devuelve "—" si no llega.
 *
 * @param {number|string|null|undefined} amountBs - Monto en bolivares.
 * @returns {string} Cadena formateada en bolivares (ej. "1.825,00 Bs.") o "—".
 */
function formatBs(amountBs) {
  if (amountBs === null || amountBs === undefined || amountBs === "") {
    return "—";
  }
  const value = Number(amountBs);
  if (!Number.isFinite(value)) return "—";
  return `${value.toLocaleString("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} Bs.`;
}

/**
 * Formatea una fecha ISO (YYYY-MM-DD) a formato legible DD/MM/YYYY.
 *
 * @param {string} isoDate - Fecha en formato YYYY-MM-DD.
 * @returns {string} Fecha formateada para mostrar en tabla.
 */
function formatDisplayDate(isoDate) {
  if (!isoDate) return "—";
  const parts = String(isoDate).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Vista principal del listado de Ventas con buscador, filtros combinados,
 * montos en doble moneda (USD/Bs) y modal de detalle financiero.
 *
 * @returns {JSX.Element} Interfaz completa del listado de ventas.
 */
export function VentasListadoPage() {
  const navigate = useNavigate();
  const [ventas, setVentas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [filtroTipoPago, setFiltroTipoPago] = useState("todos");
  const [filtroFecha, setFiltroFecha] = useState("");
  const [ventaSeleccionada, setVentaSeleccionada] = useState(null);
  const [autoImprimir, setAutoImprimir] = useState(false);

  useEffect(() => {
    let activo = true;
    obtenerVentas()
      .then((datos) => {
        if (activo && Array.isArray(datos)) {
          setVentas(datos);
        }
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, []);

  /**
   * Filtra el listado de ventas segun texto de busqueda, estado, fecha y tipo de pago.
   *
   * @param {Array<Object>} salesList - Lista completa de ventas registradas.
   * @returns {Array<Object>} Ventas que cumplen con todos los filtros activos.
   */
  const filterSalesList = (salesList) => {
    const query = busqueda.trim().toLowerCase();

    return salesList.filter((venta) => {
      const matchesSearch =
        !query ||
        String(venta.codigo || "").toLowerCase().includes(query) ||
        String(venta.cliente_nombre || "").toLowerCase().includes(query) ||
        String(venta.resumen_productos || "").toLowerCase().includes(query);

      const matchesStatus =
        filtroEstado === "todos" || venta.estado === filtroEstado;

      const matchesPayment =
        filtroTipoPago === "todos" ||
        String(venta.tipo_pago || "").toLowerCase() ===
          filtroTipoPago.toLowerCase();

      const matchesDate =
        !filtroFecha || String(venta.fecha_creacion || "") === filtroFecha;

      return matchesSearch && matchesStatus && matchesPayment && matchesDate;
    });
  };

  /**
   * Restablece todos los filtros de busqueda a su estado inicial.
   *
   * @returns {void}
   */
  const handleResetFilters = () => {
    setBusqueda("");
    setFiltroEstado("todos");
    setFiltroTipoPago("todos");
    setFiltroFecha("");
  };

  /**
   * Abre el modal de detalle para visualizar la venta seleccionada.
   *
   * @param {Object} venta - Registro de venta a inspeccionar.
   * @returns {void}
   */
  const handleOpenDetail = (venta) => {
    setAutoImprimir(false);
    setVentaSeleccionada(venta);
  };

  /**
   * Abre el comprobante de la venta y dispara la impresion directamente.
   *
   * @param {Object} venta - Registro de venta a imprimir.
   * @returns {void}
   */
  const handlePrintSale = (venta) => {
    setAutoImprimir(true);
    setVentaSeleccionada(venta);
  };

  /**
   * Redirige al formulario de edicion del pedido seleccionado.
   *
   * @param {Object} venta - Registro de venta a editar.
   * @returns {void}
   */
  const handleEditSale = (venta) => {
    navigate(`/ventas/editar/${venta.id}`, { state: { pedido: venta } });
  };

  const ventasFiltradas = filterSalesList(ventas);
  const hayFiltrosActivos =
    busqueda.trim() !== "" ||
    filtroEstado !== "todos" ||
    filtroTipoPago !== "todos" ||
    filtroFecha !== "";

  return (
    <section className="space-y-4">
      {/* Barra superior de busqueda y filtros */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Buscador por cliente o numero de pedido */}
          <div className="relative md:col-span-5">
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por cliente o número de pedido..."
              aria-label="Buscar por cliente o número de pedido"
              className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-800 placeholder:text-gray-400 focus:border-purple-600 focus:outline-none"
            />
          </div>

          {/* Filtro por estado */}
          <div className="md:col-span-2">
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              aria-label="Filtrar por estado"
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-purple-600 focus:outline-none"
            >
              {ESTADOS_VENTA.map((opcion) => (
                <option key={opcion.value} value={opcion.value}>
                  {opcion.label}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro por fecha */}
          <div className="md:col-span-3">
            <input
              type="date"
              value={filtroFecha}
              onChange={(e) => setFiltroFecha(e.target.value)}
              aria-label="Filtrar por fecha"
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-purple-600 focus:outline-none"
            />
          </div>

          {/* Filtro por tipo de pago */}
          <div className="md:col-span-2">
            <select
              value={filtroTipoPago}
              onChange={(e) => setFiltroTipoPago(e.target.value)}
              aria-label="Filtrar por tipo de pago"
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-purple-600 focus:outline-none"
            >
              <option value="todos">Tipo de pago</option>
              <option value="Contado">Contado</option>
              <option value="Crédito">Crédito</option>
            </select>
          </div>
        </div>

        {hayFiltrosActivos && (
          <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5 text-xs">
            <span className="text-gray-500">
              Mostrando {ventasFiltradas.length} de {ventas.length} registros
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-semibold text-purple-700 hover:text-purple-900"
            >
              Limpiar filtros
            </button>
          </div>
        )}
      </div>

      {/* Tarjeta con la tabla principal */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-5 py-4">
          <h2 className="text-base font-bold text-gray-900">
            Listado de Ventas y Pedidos
          </h2>
          <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700">
            {ventasFiltradas.length}{" "}
            {ventasFiltradas.length === 1 ? "registro" : "registros"}
          </span>
        </div>

        {cargando ? (
          <div className="p-8 text-center text-sm text-gray-500">
            Cargando listado de ventas...
          </div>
        ) : ventasFiltradas.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-gray-700">
              No se encontraron ventas con esos criterios
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Prueba cambiando los filtros o limpiando la búsqueda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50/80 text-xs font-semibold text-gray-700">
                <tr>
                  <th className="px-4 py-3.5">N° Pedido</th>
                  <th className="px-4 py-3.5">Cliente</th>
                  <th className="px-4 py-3.5">Fecha</th>
                  <th className="px-4 py-3.5">Monto Total (USD/Bs)</th>
                  <th className="px-4 py-3.5">Adelanto (USD/Bs)</th>
                  <th className="px-4 py-3.5">Saldo Pendiente (USD/Bs)</th>
                  <th className="px-4 py-3.5">Estado</th>
                  <th className="px-4 py-3.5 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {ventasFiltradas.map((venta) => {
                  const badge = BADGES_ESTADO[venta.estado] || {
                    texto: venta.estado,
                    clase: "bg-gray-100 text-gray-700",
                  };
                  const tieneSaldo =
                    venta.saldo_pendiente_usd !== null &&
                    venta.saldo_pendiente_usd !== undefined &&
                    Number(venta.saldo_pendiente_usd) > 0;

                  return (
                    <tr
                      key={venta.id}
                      className="transition-colors hover:bg-gray-50/80"
                    >
                      <td className="px-4 py-3.5 font-semibold text-gray-900">
                        #{venta.codigo}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="font-medium text-gray-900">
                          {venta.cliente_nombre}
                        </div>
                        <div className="text-xs text-gray-400">
                          {venta.tipo_pago || "Contado"}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-gray-600">
                        {formatDisplayDate(venta.fecha_creacion)}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="font-bold text-gray-900">
                          {formatUsd(venta.monto_total_usd)}
                        </div>
                        <div className="text-xs text-gray-500">
                          {formatBs(venta.monto_total_bs)}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="font-bold text-gray-900">
                          {formatUsd(venta.adelanto_usd)}
                        </div>
                        <div className="text-xs text-gray-500">
                          {formatBs(venta.adelanto_bs)}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div
                          className={`font-bold ${
                            tieneSaldo ? "text-amber-700" : "text-gray-900"
                          }`}
                        >
                          {formatUsd(venta.saldo_pendiente_usd)}
                        </div>
                        <div className="text-xs text-gray-500">
                          {formatBs(venta.saldo_pendiente_bs)}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${badge.clase}`}
                        >
                          {badge.texto}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(venta)}
                            className="flex flex-col items-center gap-0.5 text-gray-600 transition hover:text-purple-700"
                            title="Ver detalle financiero"
                          >
                            <span className="text-sm">🔍</span>
                            <span>Ver detalle</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleEditSale(venta)}
                            className="flex flex-col items-center gap-0.5 text-gray-600 transition hover:text-purple-700"
                            title="Editar pedido"
                          >
                            <span className="text-sm">✏️</span>
                            <span>Editar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handlePrintSale(venta)}
                            className="flex flex-col items-center gap-0.5 text-gray-600 transition hover:text-purple-700"
                            title="Imprimir comprobante"
                          >
                            <span className="text-sm">🖨️</span>
                            <span>Imprimir</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de detalle financiero y comprobante */}
      <VentaDetalleModal
        venta={ventaSeleccionada}
        autoImprimir={autoImprimir}
        onClose={() => {
          setVentaSeleccionada(null);
          setAutoImprimir(false);
        }}
      />
    </section>
  );
}

export default VentasListadoPage;