/**
 * InventarioPage.jsx — Vista principal del módulo de Inventario.
 *
 * Estructura:
 *   CabeceraPagina "Inventario"
 *     ├── Botón "Ajustar stock"  (secondary)
 *     └── Botón "+ Nuevo producto / material" (primary)
 *   Pestañas: "Productos (n)" | "Materia prima (n)"
 *   FiltrosInventario
 *   TablaInventario  (filtrada y paginada)
 *
 * Los modales (ModalProducto, ModalAjusteStock, ModalConfirmacion)
 * se integran en el Paso 3.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { FiltrosInventario } from "../components/FiltrosInventario";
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
        <Button
          variant="secondary"
          inline
          onClick={inv.abrirAjuste}
        >
          {/* Icono de ajuste (dos flechas) */}
          <svg
            viewBox="0 0 24 24"
            width={15}
            height={15}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="shrink-0"
          >
            <path d="M17 3l4 4-4 4M7 21l-4-4 4-4" />
            <path d="M21 7H3M3 17h18" />
          </svg>
          Ajustar stock
        </Button>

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

      {/*
       * ── Modales ──────────────────────────────────────────────────
       * Se agregan en el Paso 3:
       *   {inv.modal === "nuevo"             && <ModalProducto ... />}
       *   {inv.modal === "editar"            && <ModalProducto editar ... />}
       *   {inv.modal === "ajuste"            && <ModalAjusteStock ... />}
       *   {inv.modal === "confirmarEliminar" && <ModalConfirmacion ... />}
       */}
    </>
  );
}
