import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import ModalPedidoForm from "../components/model_pedido_form";
import DocumentoImprimibleView from "./documento_imprimible_view";

export function NuevoPedidoPage() {
  const { state } = useLocation();
  const pedidoAEditar = state?.pedido || null;

  const [pedidoGuardado, setPedidoGuardado] = useState(null);
  const [formularioActivo, setFormularioActivo] = useState(true);
  const contenedorRef = useRef(null);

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
        tarjeta.classList.add("max-w-none", "border", "border-slate-200", "shadow-sm");
      }
    };

    aplicarEstiloEmbebido();
    const observer = new MutationObserver(aplicarEstiloEmbebido);
    observer.observe(root, { childList: true, subtree: true });

    return () => observer.disconnect();
  }, [formularioActivo]);

  const handleGuardarPedido = async (payload) => {
    setPedidoGuardado(payload);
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
            to="/ventas/pedidos-abiertos"
            className="text-sm font-medium text-marca hover:underline"
          >
            ← Volver a pedidos
          </Link>
        </div>
      </div>

      <div ref={contenedorRef}>
        {formularioActivo && (
          <ModalPedidoForm
            is_open={true}
            on_close={handleReiniciarFormulario}
            on_save={handleGuardarPedido}
            pedido_inicial={pedidoGuardado || pedidoAEditar}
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