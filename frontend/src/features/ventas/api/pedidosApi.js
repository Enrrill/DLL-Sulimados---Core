const BASE_URL = import.meta.env.VITE_API_URL || "";
const USAR_MOCK = import.meta.env.VITE_AUTH_MOCK === "true";

export const TASA_CAMBIO_DEFAULT = 36.5;

const PEDIDOS_RESPALDO = [
  {
    id: 1,
    codigo: "1009",
    cliente_nombre: "Ramón Villalba",
    cliente_documento: "V-16230411",
    cliente_telefono: "0414-5551209",
    resumen_productos: "40 tazas personalizadas 11 oz",
    lineas_pedido: [
      {
        producto_nombre: "Taza personalizada",
        medida_talla: "11 oz",
        cantidad: 40,
        precio_unitario: 4.5,
      },
    ],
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
    cliente_documento: "V-21450988",
    cliente_telefono: "0424-5558814",
    resumen_productos: "1 taza mágica y 2 gorras personalizadas",
    lineas_pedido: [
      {
        producto_nombre: "Taza mágica sublimada",
        medida_talla: "11 oz",
        cantidad: 1,
        precio_unitario: 15,
      },
      {
        producto_nombre: "Gorra personalizada",
        medida_talla: "Única",
        cantidad: 2,
        precio_unitario: 15,
      },
    ],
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
    cliente_documento: "V-23891004",
    cliente_telefono: "0412-5554410",
    resumen_productos: "12 franelas sublimadas full print M",
    lineas_pedido: [
      {
        producto_nombre: "Franela sublimada full print",
        medida_talla: "M",
        cantidad: 12,
        precio_unitario: 12,
      },
    ],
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
    cliente_documento: "V-19002341",
    cliente_telefono: "0416-5559011",
    resumen_productos: "6 gorras personalizadas",
    lineas_pedido: [
      {
        producto_nombre: "Gorra personalizada",
        medida_talla: "Única",
        cantidad: 6,
        precio_unitario: 10,
      },
    ],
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
    cliente_documento: "J-40912345-6",
    cliente_telefono: "0414-5557715",
    resumen_productos: "25 franelas deportivas sublimadas",
    lineas_pedido: [
      {
        producto_nombre: "Franela deportiva sublimada",
        medida_talla: "Surtida",
        cantidad: 25,
        precio_unitario: 10,
      },
    ],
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
    cliente_documento: "V-18452310",
    cliente_telefono: "0414-5550101",
    resumen_productos: "15 tazas blancas 11 oz sublimadas",
    lineas_pedido: [
      {
        producto_nombre: "Taza blanca sublimada",
        medida_talla: "11 oz",
        cantidad: 15,
        precio_unitario: 5,
      },
    ],
    fecha_creacion: "2026-11-20",
    fecha_entrega: "2026-11-24",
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
    cliente_documento: "V-20114982",
    cliente_telefono: "0424-5550104",
    resumen_productos: "10 franelas algodón poliéster talla L",
    lineas_pedido: [
      {
        producto_nombre: "Franela algodón poliéster",
        medida_talla: "L",
        cantidad: 10,
        precio_unitario: 12,
      },
    ],
    fecha_creacion: "2026-11-22",
    fecha_entrega: "2026-11-26",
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
    cliente_documento: "V-24309115",
    cliente_telefono: "0412-5550106",
    resumen_productos: "5 termos deportivos personalizados",
    lineas_pedido: [
      {
        producto_nombre: "Termo deportivo personalizado",
        medida_talla: "600 ml",
        cantidad: 5,
        precio_unitario: 17,
      },
    ],
    fecha_creacion: "2026-11-25",
    fecha_entrega: "2026-11-28",
    tipo_pago: "Contado",
    monto_total_usd: 85,
    adelanto_usd: 0,
    saldo_pendiente_usd: 0,
    estado: "anulado",
    motivo_anulacion: "Cliente cambió diseño fuera de plazo",
  },
];

export async function obtenerPedidosAbiertos() {
  if (USAR_MOCK) return PEDIDOS_RESPALDO;

  const resp = await fetch(`${BASE_URL}/api/ventas/pedidos-abiertos`);
  if (!resp.ok) throw new Error("No se pudieron cargar los pedidos abiertos");
  const data = await resp.json();
  return Array.isArray(data) ? data : data.pedidos || [];
}

export async function obtenerVentas() {
  if (USAR_MOCK) return VENTAS_RESPALDO;

  const resp = await fetch(`${BASE_URL}/api/ventas`);
  if (!resp.ok) throw new Error("No se pudo cargar el listado de ventas");
  const data = await resp.json();
  return Array.isArray(data) ? data : data.ventas || [];
}

export async function crearPedidoApi(nuevoPedido) {
  if (USAR_MOCK) {
    return {
      ...nuevoPedido,
      id: Date.now(),
      codigo: String(Math.floor(1020 + Math.random() * 900)),
      estado: nuevoPedido.estado || "cotizado",
      etapa_produccion: "diseno",
    };
  }

  const resp = await fetch(`${BASE_URL}/api/ventas/pedidos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(nuevoPedido),
  });
  if (!resp.ok) throw new Error("No se pudo crear el pedido");
  return await resp.json();
}

export async function actualizarPedidoApi(pedidoId, datos) {
  if (USAR_MOCK) {
    return { id: pedidoId, ...datos };
  }

  const resp = await fetch(`${BASE_URL}/api/ventas/pedidos/${pedidoId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(datos),
  });
  if (!resp.ok) throw new Error("No se pudo actualizar el pedido");
  return await resp.json();
}

export async function actualizarEstadoPedidoApi(pedidoId, nuevoEstado) {
  if (USAR_MOCK) {
    return { id: pedidoId, estado: nuevoEstado };
  }

  const resp = await fetch(`${BASE_URL}/api/ventas/pedidos/${pedidoId}/estado`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ estado: nuevoEstado }),
  });
  if (!resp.ok) throw new Error("No se pudo actualizar el estado del pedido");
  return await resp.json();
}

export async function actualizarEtapaProduccionApi(pedidoId, etapaProduccion) {
  if (USAR_MOCK) {
    return { id: pedidoId, etapa_produccion: etapaProduccion };
  }

  const resp = await fetch(`${BASE_URL}/api/ventas/pedidos/${pedidoId}/etapa`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ etapa_produccion: etapaProduccion }),
  });
  if (!resp.ok) throw new Error("No se pudo actualizar la etapa de producción");
  return await resp.json();
}

export async function anularPedidoApi(pedidoId, motivo) {
  if (USAR_MOCK) {
    return { id: pedidoId, estado: "anulado", motivo };
  }

  const resp = await fetch(`${BASE_URL}/api/ventas/pedidos/${pedidoId}/anular`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ motivo }),
  });
  if (!resp.ok) throw new Error("No se pudo anular el pedido");
  return await resp.json();
}