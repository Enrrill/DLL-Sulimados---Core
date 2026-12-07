import { useState, useEffect } from "react";
import { PedidoCard } from "../components/PedidoCard";
import {
  TASA_CAMBIO_DEFAULT,
  obtenerPedidosAbiertos,
  actualizarEstadoPedidoApi,
  actualizarEtapaProduccionApi,
} from "../api/pedidosApi";
import { useAviso } from "../../../hooks/useAviso";
import DocumentoImprimibleView from "./documento_imprimible_view";

const COLUMNAS_KANBAN = [
  { id: "cotizado", titulo: "Cotizado" },
  { id: "confirmado", titulo: "Confirmado" },
  { id: "en_produccion", titulo: "En producción" },
  { id: "listo", titulo: "Listo para entregar" },
  { id: "entregado", titulo: "Entregado" },
];

const ORDEN_ETAPAS = ["diseno", "impresion", "planchado"];

export function PedidosAbiertosPage({ tasa_cambio = TASA_CAMBIO_DEFAULT }) {
  const [pedidos, setPedidos] = useState([]);
  const [pedidoImprimir, setPedidoImprimir] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const mostrarAviso = useAviso((s) => s.mostrar);

  useEffect(() => {
    let activo = true;
    obtenerPedidosAbiertos()
      .then((datos) => {
        if (activo && Array.isArray(datos)) {
          setPedidos(datos);
        }
      })
      .catch(() => {
        if (activo) {
          mostrarAviso("No se pudieron cargar los pedidos abiertos.", { tono: "peligro" });
        }
      });
    return () => {
      activo = false;
    };
  }, [mostrarAviso]);

  const terminoBusqueda = busqueda.trim().toLowerCase();
  const pedidosFiltrados = pedidos.filter((pedido) => {
    if (!terminoBusqueda) return true;
    const codigoTexto = String(pedido.codigo ?? pedido.id ?? "").toLowerCase();
    const clienteTexto = String(pedido.cliente_nombre ?? pedido.cliente ?? "").toLowerCase();
    const productosTexto = String(pedido.resumen_productos ?? "").toLowerCase();
    return (
      codigoTexto.includes(terminoBusqueda) ||
      clienteTexto.includes(terminoBusqueda) ||
      productosTexto.includes(terminoBusqueda)
    );
  });

  const handleCambiarEstado = async (pedidoId, nuevoEstado) => {
    try {
      const actualizado = await actualizarEstadoPedidoApi(pedidoId, nuevoEstado);
      setPedidos((prev) =>
        prev.map((p) => (p.id === pedidoId ? { ...p, ...actualizado } : p))
      );
    } catch {
      mostrarAviso("No se pudo cambiar el estado. Intenta de nuevo.", { tono: "peligro" });
    }
  };

  const handleAvanzarEtapa = async (pedidoId) => {
    const pedidoActual = pedidos.find((p) => p.id === pedidoId);
    if (!pedidoActual) return;

    const indiceActual = ORDEN_ETAPAS.indexOf(pedidoActual.etapa_produccion || "diseno");
    const siguienteEtapa =
      ORDEN_ETAPAS[Math.min(indiceActual + 1, ORDEN_ETAPAS.length - 1)];

    try {
      const actualizado = await actualizarEtapaProduccionApi(pedidoId, siguienteEtapa);
      setPedidos((prev) =>
        prev.map((p) => (p.id === pedidoId ? { ...p, ...actualizado } : p))
      );
    } catch {
      mostrarAviso("No se pudo avanzar la etapa. Intenta de nuevo.", { tono: "peligro" });
    }
  };

  return (
    <section>
      <header className="mb-5">
        <h2 className="text-xl font-bold text-texto">Pedidos por entregar</h2>
        <p className="text-sm text-texto-secundario">
          Seguimiento visual del flujo de producción y entrega ({pedidos.length} pedidos)
        </p>
      </header>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] max-w-md flex-1">
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por # pedido, cliente o producto..."
            className="w-full rounded-[var(--radius-campo)] border border-borde bg-superficie px-3.5 py-2 text-sm text-texto shadow-xs placeholder:text-icono focus:border-marca focus:outline-none"
          />
        </div>
        {busqueda && (
          <button
            type="button"
            onClick={() => setBusqueda("")}
            className="rounded-[var(--radius-campo)] border border-borde bg-chip px-3 py-2 text-xs font-medium text-texto-secundario transition hover:bg-borde/60"
          >
            Limpiar filtro
          </button>
        )}
      </div>

      <div className="flex flex-col gap-4 pb-4 lg:flex-row lg:overflow-x-auto">
        {COLUMNAS_KANBAN.map((columna) => {
          const pedidosColumna = pedidosFiltrados.filter((pedido) => pedido.estado === columna.id);

          return (
            <div
              key={columna.id}
              className="flex w-full flex-col rounded-2xl bg-chip/70 p-3.5 lg:min-h-[420px] lg:w-[275px] lg:shrink-0"
            >
              <div className="mb-3 flex items-center justify-between gap-2 px-1">
                <h3 className="truncate text-sm font-semibold text-texto">
                  {columna.titulo}
                </h3>
                <span className="shrink-0 rounded-full bg-superficie px-2 py-0.5 text-xs font-semibold text-texto-secundario shadow-xs">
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
                      onImprimir={setPedidoImprimir}
                    />
                  ))
                ) : (
                  <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-borde p-4 text-center text-xs text-texto-secundario">
                    Sin pedidos en esta etapa
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {pedidoImprimir && (
        <DocumentoImprimibleView
          pedido={pedidoImprimir}
          onClose={() => setPedidoImprimir(null)}
        />
      )}
    </section>
  );
}

export default PedidosAbiertosPage;