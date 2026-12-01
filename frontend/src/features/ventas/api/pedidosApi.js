const BASE_URL = import.meta.env.VITE_API_URL || "";

export const TASA_CAMBIO_DEFAULT = 36.5;

const PEDIDOS_RESPALDO = [
  {
    id: 1,
    codigo: "1009",
    cliente_nombre: "Ramón Villalba",
    cliente_telefono: "0414-5551209",
    resumen_productos: "40 tazas personalizadas 11 oz",
    fecha_creacion: "2026-11-26",
    fecha_entrega: "05/12",
    tipo_pago: "Crédito",
    monto_total_usd: 180,
    adelanto_usd: 90,
    saldo_pendiente_usd: 90,
    estado: "confirmado",
    etapa_produccion: "diseno",
  },
  {
    id: 2,
    codigo: "1014",
    cliente_nombre: "Lucía Ortiz",
    cliente_telefono: "0424-5558814",
    resumen_productos: "1 taza mágica y 2 gorras personalizadas",
    fecha_creacion: "2026-11-27",
    fecha_entrega: "02/12",
    tipo_pago: "Crédito",
    monto_total_usd: 45,
    adelanto_usd: 20,
    saldo_pendiente_usd: 25,
    estado: "en_produccion",
    etapa_produccion: "impresion",
  },
  {
    id: 3,
    codigo: "1010",
    cliente_nombre: "Paola Fernández",
    cliente_telefono: "0412-5554410",
    resumen_productos: "12 franelas sublimadas full print M",
    fecha_creacion: "2026-11-27",
    fecha_entrega: "03/12",
    tipo_pago: "Crédito",
    monto_total_usd: 144,
    adelanto_usd: 72,
    saldo_pendiente_usd: 72,
    estado: "en_produccion",
    etapa_produccion: "planchado",
  },
  {
    id: 4,
    codigo: "1011",
    cliente_nombre: "Jorge Benítez",
    cliente_telefono: "0416-5559011",
    resumen_productos: "6 gorras personalizadas",
    fecha_creacion: "2026-11-28",
    fecha_entrega: "Mañana",
    tipo_pago: "Contado",
    monto_total_usd: 60,
    adelanto_usd: 60,
    saldo_pendiente_usd: 0,
    estado: "listo",
    etapa_produccion: "planchado",
  },
  {
    id: 5,
    codigo: "1015",
    cliente_nombre: "Carlos Mendoza",
    cliente_telefono: "0414-5557715",
    resumen_productos: "25 franelas deportivas sublimadas",
    fecha_creacion: "2026-11-29",
    fecha_entrega: "08/12",
    tipo_pago: "Contado",
    monto_total_usd: 250,
    adelanto_usd: 125,
    saldo_pendiente_usd: 125,
    estado: "cotizado",
    etapa_produccion: "diseno",
  },
];

const VENTAS_RESPALDO = [
  {
    id: 101,
    codigo: "1001",
    cliente_nombre: "María Lovera",
    cliente_telefono: "0414-5550101",
    resumen_productos: "15 tazas blancas 11 oz sublimadas",
    fecha_creacion: "2026-11-20",
    fecha_entrega: "24/11",
    tipo_pago: "Contado",
    monto_total_usd: 75,
    adelanto_usd: 75,
    saldo_pendiente_usd: 0,
    estado: "facturado",
  },
  {
    id: 102,
    codigo: "1004",
    cliente_nombre: "Luis Ortiz",
    cliente_telefono: "0424-5550104",
    resumen_productos: "10 franelas algodón poliéster talla L",
    fecha_creacion: "2026-11-22",
    fecha_entrega: "26/11",
    tipo_pago: "Crédito",
    monto_total_usd: 120,
    adelanto_usd: 80,
    saldo_pendiente_usd: 40,
    estado: "entregado",
  },
  {
    id: 103,
    codigo: "1006",
    cliente_nombre: "Andrea Gómez",
    cliente_telefono: "0412-5550106",
    resumen_productos: "5 termos deportivos personalizados",
    fecha_creacion: "2026-11-25",
    fecha_entrega: "28/11",
    tipo_pago: "Contado",
    monto_total_usd: 85,
    adelanto_usd: 0,
    saldo_pendiente_usd: 0,
    estado: "anulado",
    motivo_anulacion: "Cliente cambió diseño fuera de plazo",
  },
];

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

export async function obtenerVentas() {
  try {
    const resp = await fetch(`${BASE_URL}/api/ventas`);
    if (!resp.ok) throw new Error("Respuesta no exitosa del servidor");
    const data = await resp.json();
    return Array.isArray(data) ? data : data.ventas || VENTAS_RESPALDO;
  } catch {
    return VENTAS_RESPALDO;
  }
}

export async function crearPedidoApi(nuevoPedido) {
  try {
    const resp = await fetch(`${BASE_URL}/api/ventas/pedidos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nuevoPedido),
    });
    if (!resp.ok) throw new Error("No se pudo crear el pedido");
    return await resp.json();
  } catch {
    return {
      ...nuevoPedido,
      id: Date.now(),
      codigo: String(Math.floor(1020 + Math.random() * 900)),
      estado: nuevoPedido.estado || "cotizado",
      etapa_produccion: "diseno",
    };
  }
}

export async function actualizarPedidoApi(pedidoId, datos) {
  try {
    const resp = await fetch(`${BASE_URL}/api/ventas/pedidos/${pedidoId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });
    if (!resp.ok) throw new Error("No se pudo actualizar el pedido");
    return await resp.json();
  } catch {
    return { id: pedidoId, ...datos };
  }
}

export async function actualizarEstadoPedidoApi(pedidoId, nuevoEstado) {
  try {
    await fetch(`${BASE_URL}/api/ventas/pedidos/${pedidoId}/estado`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado: nuevoEstado }),
    });
  } catch {
    // Actualizacion optimista en UI si el backend aun no está conectado
  }
}

export async function actualizarEtapaProduccionApi(pedidoId, etapaProduccion) {
  try {
    await fetch(`${BASE_URL}/api/ventas/pedidos/${pedidoId}/etapa`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ etapa_produccion: etapaProduccion }),
    });
  } catch {
    // Actualizacion optimista en UI si el backend aun no está conectado
  }
}

export async function anularPedidoApi(pedidoId, motivo) {
  try {
    await fetch(`${BASE_URL}/api/ventas/pedidos/${pedidoId}/anular`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motivo }),
    });
  } catch {
    // Actualizacion optimista en UI si el backend aun no está conectado
  }
}