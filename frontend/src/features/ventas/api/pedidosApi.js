const BASE_URL = import.meta.env.VITE_API_URL || "";

const PEDIDOS_RESPALDO = [
  {
    id: 1014,
    cliente_nombre: "Lucía Ortiz",
    resumen_productos: "1 taza mágica y 2 gorras personalizadas",
    estado: "en_produccion",
    etapa_produccion: "impresion",
    fecha_entrega: "02/11",
    tipo_pago: "Crédito",
    monto_usd: 180,
  },
  {
    id: 1010,
    cliente_nombre: "Paola Fernández",
    resumen_productos: "12 remeras sublimadas full print M",
    estado: "en_produccion",
    etapa_produccion: "planchado",
    fecha_entrega: "03/11",
    tipo_pago: "Crédito",
    monto_usd: 1080,
  },
];

/**
 * Obtiene los pedidos abiertos desde la API o usa respaldo local si no responde.
 *
 * @returns {Promise<Array>} Lista de pedidos.
 */
export async function obtenerPedidosAbiertos() {
  try {
    const resp = await fetch(`${BASE_URL}/api/ventas/pedidos-abiertos`);
    if (!resp.ok) throw new Error("Respuesta no exitosa del servidor");
    const data = await resp.json();
    return Array.isArray(data) ? data : data.pedidos || PEDIDOS_RESPALDO;
  } catch {
    return PEDIDOS_RESPALDO;
  }
}

/**
 * Actualiza el estado principal del pedido en el backend (si está disponible).
 *
 * @param {number|string} pedidoId - Identificador del pedido.
 * @param {string} nuevoEstado - Nuevo estado del Kanban.
 */
export async function actualizarEstadoPedidoApi(pedidoId, nuevoEstado) {
  try {
    await fetch(`${BASE_URL}/api/ventas/pedidos/${pedidoId}/estado`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado: nuevoEstado }),
    });
  } catch {
    // Se mantiene actualización optimista en UI si el backend aún no está conectado
  }
}

/**
 * Actualiza la etapa interna de producción en el backend (si está disponible).
 *
 * @param {number|string} pedidoId - Identificador del pedido.
 * @param {string} etapaProduccion - Nueva etapa ('diseno' | 'impresion' | 'planchado').
 */
export async function actualizarEtapaProduccionApi(pedidoId, etapaProduccion) {
  try {
    await fetch(`${BASE_URL}/api/ventas/pedidos/${pedidoId}/etapa`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ etapa_produccion: etapaProduccion }),
    });
  } catch {
    // Se mantiene actualización optimista en UI si el backend aún no está conectado
  }
}