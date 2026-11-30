import { useState, useEffect } from "react";
import { PedidoCard } from "../components/PedidoCard";
import {
  obtenerPedidosAbiertos,
  actualizarEstadoPedidoApi,
  actualizarEtapaProduccionApi,
} from "../api/pedidosApi";

const COLUMNAS_KANBAN = [
  { id: "cotizado", titulo: "Cotizado" },
  { id: "confirmado", titulo: "Confirmado" },
  { id: "en_produccion", titulo: "En producción" },
  { id: "listo", titulo: "Listo para entregar" },
  { id: "entregado", titulo: "Entregado" },
];

const PEDIDOS_INICIALES = [
  {
    id: 1,
    codigo: "1009",
    cliente_nombre: "Ramón Villalba",
    resumen_productos: "40 tazas personalizadas 11 oz",
    fecha_entrega: "05/11",
    tipo_pago: "Crédito",
    monto_total_usd: 1800,
    estado: "confirmado",
    etapa_produccion: "diseno",
  },
  {
    id: 2,
    codigo: "1014",
    cliente_nombre: "Lucía Ortiz",
    resumen_productos: "1 taza mágica y 2 gorras personalizadas",
    fecha_entrega: "02/11",
    tipo_pago: "Crédito",
    monto_total_usd: 180,
    estado: "en_produccion",
    etapa_produccion: "impresion",
  },
  {
    id: 3,
    codigo: "1010",
    cliente_nombre: "Paola Fernández",
    resumen_productos: "12 remeras sublimadas full print M",
    fecha_entrega: "03/11",
    tipo_pago: "Crédito",
    monto_total_usd: 1080,
    estado: "en_produccion",
    etapa_produccion: "planchado",
  },
  {
    id: 4,
    codigo: "1011",
    cliente_nombre: "Jorge Benítez",
    resumen_productos: "6 gorras personalizadas",
    fecha_entrega: "Mañana",
    tipo_pago: "Contado",
    monto_total_usd: 330,
    estado: "listo",
    etapa_produccion: "planchado",
  },
  {
    id: 5,
    codigo: "1015",
    cliente_nombre: "Carlos Mendoza",
    resumen_productos: "25 franelas deportivas sublimadas",
    fecha_entrega: "08/11",
    tipo_pago: "Contado",
    monto_total_usd: 625,
    estado: "cotizado",
    etapa_produccion: "diseno",
  },
];

/**
 * Vista principal de Pedidos Abiertos organizada como tablero Kanban
 * segun los estados oficiales del sistema de ventas.
 *
 * @param {Object} props - Propiedades del componente.
 * @param {number} [props.tasa_cambio=52.5] - Tasa del dia para conversion USD/Bs.
 * @returns {JSX.Element} Tablero Kanban interactivo con columnas y tarjetas.
 */
export function PedidosAbiertosPage({ tasa_cambio = 52.5 }) {
  const [pedidos, setPedidos] = useState(PEDIDOS_INICIALES);

  /**
   * Actualiza visualmente el estado de un pedido en el tablero local.
   *
   * @param {number|string} pedidoId - Identificador del pedido.
   * @param {string} nuevoEstado - Siguiente estado oficial del pedido.
   */
  const [busqueda, setBusqueda] = useState("");
  useEffect(() => {
    let activo = true;
    obtenerPedidosAbiertos().then((datos) => {
      if (activo && Array.isArray(datos) && datos.length > 0) {
        setPedidos(datos);
      }
    });
    return () => {
      activo = false;
    };
  }, []);
  const terminoBusqueda = busqueda.trim().toLowerCase();
  const pedidosFiltrados = pedidos.filter((pedido) => {
    if (!terminoBusqueda) return true;
    const idTexto = String(pedido.id ?? "").toLowerCase();
    const clienteTexto = String(pedido.cliente_nombre ?? pedido.cliente ?? "").toLowerCase();
    const productosTexto = String(pedido.resumen_productos ?? "").toLowerCase();
    return (
      idTexto.includes(terminoBusqueda) ||
      clienteTexto.includes(terminoBusqueda) ||
      productosTexto.includes(terminoBusqueda)
    );
  });
  const handleCambiarEstado = (pedidoId, nuevoEstado) => {
    setPedidos((prevPedidos) =>
      prevPedidos.map((pedido) =>
        pedido.id === pedidoId ? { ...pedido, estado: nuevoEstado } : pedido
      )
    );
    actualizarEstadoPedidoApi(pedidoId, nuevoEstado);
  };
  const ORDEN_ETAPAS = ["diseno", "impresion", "planchado"];

  /**
   * Avanza la etapa interna de produccion de un pedido en curso.
   *
   * @param {number|string} pedidoId - Identificador del pedido.
   */
  const handleAvanzarEtapa = (pedidoId) => {
    let etapaAEnviar = null;
    setPedidos((prevPedidos) =>
      prevPedidos.map((pedido) => {
        if (pedido.id !== pedidoId) return pedido;
        const indiceActual = ORDEN_ETAPAS.indexOf(pedido.etapa_produccion || "diseno");
        const siguienteEtapa =
          ORDEN_ETAPAS[Math.min(indiceActual + 1, ORDEN_ETAPAS.length - 1)];
          etapaAEnviar = siguienteEtapa;
        return { ...pedido, etapa_produccion: siguienteEtapa };
      })
    );
    if (etapaAEnviar) {
  actualizarEtapaProduccionApi(pedidoId, etapaAEnviar);
}
  };

  return (
    <section className="p-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pedidos por entregar</h1>
          <p className="text-sm text-gray-500">
            Seguimiento visual del flujo de produccion y entrega ({pedidos.length} pedidos)
          </p>

          <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por # pedido, cliente o producto..."
            className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-sm text-gray-800 shadow-xs placeholder:text-gray-400 focus:border-purple-500 focus:outline-none"
          />
        </div>
        {busqueda && (
          <button
            type="button"
            onClick={() => setBusqueda("")}
            className="rounded-lg border border-gray-200 bg-gray-100 px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-200"
          >
            Limpiar filtro
          </button>
        )}
      </div>

        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {COLUMNAS_KANBAN.map((columna) => {
          const pedidosColumna = pedidosFiltrados.filter((pedido) => pedido.estado === columna.id);

          return (
            <div
              key={columna.id}
              className="flex min-h-[420px] flex-col rounded-2xl bg-gray-100/80 p-3.5"
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-gray-800">{columna.titulo}</h2>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-gray-600 shadow-xs">
                  {pedidosColumna.length}
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-3">
                {pedidosColumna.length > 0 ? (
                  pedidosColumna.map((pedido) => (
                    <PedidoCard
                      key={pedido.id}
                      pedido={pedido}
                      tasa_cambio={tasa_cambio}
                      onCambiarEstado={handleCambiarEstado}
                      onAvanzarEtapa={handleAvanzarEtapa}
                    />
                  ))
                ) : (
                  <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-gray-300 p-4 text-center text-xs text-gray-400">
                    Sin pedidos en esta etapa
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default PedidosAbiertosPage;