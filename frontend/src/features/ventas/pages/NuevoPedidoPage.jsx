import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import ModalPedidoForm from "../components/model_pedido_form";
import DocumentoImprimibleView from "./documento_imprimible_view";
import { TASA_CAMBIO_DEFAULT } from "../api/pedidosApi";

function normalizarFechaInput(fecha) {
  if (!fecha || typeof fecha !== "string") return "";
  const limpia = fecha.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpia)) return limpia;

  const partes = limpia.split("/");
  if (partes.length === 3) {
    const [dia, mes, anio] = partes;
    return `${anio}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
  }
  if (partes.length === 2) {
    const [dia, mes] = partes;
    const anioActual = new Date().getFullYear();
    return `${anioActual}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
  }
  return "";
}

function normalizarPedidoParaFormulario(pedido) {
  if (!pedido) return null;

  const lineas =
    Array.isArray(pedido.lineas_pedido) && pedido.lineas_pedido.length > 0
      ? pedido.lineas_pedido
      : pedido.resumen_productos || pedido.monto_total_usd
        ? [
            {
              producto_nombre: pedido.resumen_productos || "Pedido general",
              medida_talla: "Única",
              cantidad: 1,
              precio_unitario: Number(pedido.monto_total_usd || 0),
            },
          ]
        : undefined;

  const tipoCobroNormalizado =
    pedido.tipo_cobro ||
    (String(pedido.tipo_pago || "").toLowerCase() === "contado"
      ? "contado"
      : "abono");

  return {
    ...pedido,
    codigo_pedido:
      pedido.codigo_pedido || (pedido.codigo ? `PED-${pedido.codigo}` : undefined),
    cliente_nombre: pedido.cliente_nombre || "",
    cliente_documento: pedido.cliente_documento || "",
    cliente_telefono: pedido.cliente_telefono || "",
    fecha_entrega:
      normalizarFechaInput(pedido.fecha_entrega) ||
      normalizarFechaInput(pedido.fecha_creacion),
    moneda: pedido.moneda || "USD",
    tipo_cobro: tipoCobroNormalizado,
    adelanto: pedido.adelanto ?? pedido.adelanto_usd ?? 0,
    estado: pedido.estado || "cotizado",
    motivo_anulacion: pedido.motivo_anulacion || "",
    observaciones: pedido.observaciones || "",
    ...(lineas ? { lineas_pedido: lineas } : {}),
  };
}

export function NuevoPedidoPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const pedidoAEditar = state?.pedido || null;

  const [pedidoGuardado, setPedidoGuardado] = useState(null);
  const [formularioActivo, setFormularioActivo] = useState(true);
  const contenedorRef = useRef(null);
  const recienGuardadoRef = useRef(false);

  const rutaRetorno = pedidoAEditar
    ? "/ventas/listado"
    : "/ventas/pedidos-abiertos";

  const pedidoInicialNormalizado = useMemo(
    () => normalizarPedidoParaFormulario(pedidoGuardado || pedidoAEditar),
    [pedidoGuardado, pedidoAEditar]
  );

  useEffect(() => {
    const root = contenedorRef.current;
    if (!root) return;

    // Convierte el overlay fixed inset-0 de ModalPedidoForm en un bloque integrado en la página
    const aplicarEstiloEmbebido = () => {
      const overlay = root.querySelector('[role="dialog"]');
      if (overlay) {
        overlay.classList.remove(
          "fixed",
          "inset-0",
          "z-50",
          "flex",
          "items-center",
          "justify-center",
          "overflow-y-auto",
          "bg-black/50",
          "p-4"
        );
        overlay.classList.add("w-full");
      }

      const tarjeta = overlay?.firstElementChild;
      if (tarjeta) {
        tarjeta.classList.remove("my-8", "max-w-4xl", "shadow-xl");
        tarjeta.classList.add(
          "max-w-none",
          "border",
          "border-slate-200",
          "shadow-sm"
        );
      }
    };

    aplicarEstiloEmbebido();
    const observer = new MutationObserver(aplicarEstiloEmbebido);
    observer.observe(root, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, [formularioActivo]);

  const handleGuardarPedido = async (payload) => {
    recienGuardadoRef.current = true;
    setPedidoGuardado(payload);
  };

  const handleCerrarFormulario = () => {
    // Si on_close se disparó automáticamente tras guardar, permanecemos aquí para mostrar el documento imprimible
    if (recienGuardadoRef.current) {
      recienGuardadoRef.current = false;
      return;
    }
    navigate(rutaRetorno);
  };

  const handleReiniciarFormulario = () => {
    setPedidoGuardado(null);
    setFormularioActivo(false);
    requestAnimationFrame(() => {
      setFormularioActivo(true);
    });
  };

  return (
    <section className="space-y-6 rounded-[var(--radius-tarjeta)] border border-dashed border-borde p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-4">
          {pedidoGuardado && (
            <button
              type="button"
              onClick={handleReiniciarFormulario}
              className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Nuevo pedido en blanco
            </button>
          )}
          <Link
            to={rutaRetorno}
            className="text-sm font-medium text-marca hover:underline"
          >
            {pedidoAEditar ? "← Volver a ventas" : "← Volver a pedidos"}
          </Link>
        </div>
      </div>

      <div ref={contenedorRef}>
        {formularioActivo && (
          <ModalPedidoForm
            is_open={true}
            on_close={handleCerrarFormulario}
            on_save={handleGuardarPedido}
            pedido_inicial={pedidoInicialNormalizado}
            tasa_cambio={TASA_CAMBIO_DEFAULT}
          />
        )}
      </div>

      {pedidoGuardado && (
        <div className="space-y-3 border-t border-slate-200 pt-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">
              Documento imprimible del pedido
            </h3>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
            >
              Imprimir documento
            </button>
          </div>
          <DocumentoImprimibleView pedido={pedidoGuardado} />
        </div>
      )}
    </section>
  );
}

export default NuevoPedidoPage;