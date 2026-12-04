/**
 * InventarioPage.jsx — Vista principal del módulo de Inventario.
 *
 * Estructura:
 *   CabeceraPagina "Inventario"
 *     └── Botón "+ Nuevo producto / material" (primary)
 *   Pestañas: "Productos (n)" | "Materia prima (n)"
 *   FiltrosInventario
 *   TablaInventario  (filtrada y paginada)
 *
 * Los modales (ModalProducto, ModalConfirmacion) se montan
 * condicionalmente según el estado `modal` de useInventario.
 * Nota: `ModalAjusteStock.jsx` se conserva en el código para reutilizarlo en Auditoría.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { FiltrosInventario } from "../components/FiltrosInventario";
import { ModalConfirmacion } from "../components/ModalConfirmacion";
import { ModalProducto } from "../components/ModalProducto";
import { TablaInventario } from "../components/TablaInventario";
import { useInventario } from "../hooks/useInventario";

/* ── Componente de pestaña individual ─────────────────────────────── */
function Pestana({ activa, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "flex items-center gap-1.5 border-b-2 pb-2.5 text-sm font-medium transition-colors duration-120 focus-visible:outline-marca " +
        (activa
          ? "border-marca text-marca"
          : "border-transparent text-texto-secundario hover:text-texto hover:border-borde-fuerte")
      }
    >
      {children}
    </button>
  );
}

/* ── Página principal ─────────────────────────────────────────────── */
export function InventarioPage() {
  const inv = useInventario();

  /* Etiqueta del botón primario según la pestaña activa */
  const labelNuevo =
    inv.pestana === "PRODUCTO" ? "+ Nuevo producto" : "+ Nuevo material";

  return (
    <>
      {/* ── Encabezado ─────────────────────────────────────────────── */}
      <CabeceraPagina titulo="Inventario">
        <Button variant="primary" inline onClick={inv.abrirNuevo}>
          {labelNuevo}
        </Button>
      </CabeceraPagina>

      {/* ── Pestañas ───────────────────────────────────────────────── */}
      <div
        className="mb-5 flex gap-6 border-b border-borde"
        role="tablist"
        aria-label="Tipo de ítem"
      >
        <Pestana
          activa={inv.pestana === "PRODUCTO"}
          onClick={() => inv.cambiarPestana("PRODUCTO")}
        >
          Productos
          <span className="rounded-full bg-chip px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-texto-secundario">
            {inv.cantidadProductos}
          </span>
        </Pestana>

        <Pestana
          activa={inv.pestana === "MATERIAL"}
          onClick={() => inv.cambiarPestana("MATERIAL")}
        >
          Materia prima
          <span className="rounded-full bg-chip px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-texto-secundario">
            {inv.cantidadMateriales}
          </span>
        </Pestana>
      </div>

      {/* ── Filtros ────────────────────────────────────────────────── */}
      <div className="mb-4">
        <FiltrosInventario
          busqueda={inv.busqueda}
          setBusqueda={inv.setBusqueda}
          categoria={inv.categoria}
          setCategoria={inv.setCategoria}
          color={inv.color}
          setColor={inv.setColor}
          soloSinStock={inv.soloSinStock}
          setSoloSinStock={inv.setSoloSinStock}
          categorias={inv.categorias}
          colores={inv.colores}
        />
      </div>

      {/* ── Tabla principal ────────────────────────────────────────── */}
      <TablaInventario
        items={inv.itemsFiltrados}
        porPagina={inv.porPagina}
        pagina={inv.pagina}
        setPagina={inv.setPagina}
        onEditar={inv.abrirEditar}
        onEliminar={inv.abrirConfirmarEliminar}
      />

      {/* ── Modales ────────────────────────────────────────────────── */}
      {inv.modal === "nuevo" && (
        <ModalProducto
          key={`nuevo-${inv.pestana}`}
          modo="nuevo"
          tipoInicial={inv.pestana}
          onGuardar={inv.crearItem}
          onCerrar={inv.cerrarModal}
        />
      )}

      {inv.modal === "editar" && inv.itemSeleccionado && (
        <ModalProducto
          key={`editar-${inv.itemSeleccionado.id}`}
          modo="editar"
          item={inv.itemSeleccionado}
          onGuardar={inv.editarItem}
          onCerrar={inv.cerrarModal}
        />
      )}

      {inv.modal === "confirmarEliminar" && inv.itemSeleccionado && (
        <ModalConfirmacion
          titulo="Eliminar ítem"
          mensaje="¿Seguro que deseas eliminar este ítem del inventario?"
          detalle={inv.itemSeleccionado.descripcion || "Ítem sin descripción"}
          textoConfirmar="Eliminar"
          onConfirmar={() => inv.eliminarItem(inv.itemSeleccionado.id)}
          onCerrar={inv.cerrarModal}
        />
      )}
    </>
  );
}
