/**
 * InventarioPage.jsx — Catálogo de inventario en modo SOLO LECTURA.
 *
 * Pestañas:
 *   - Productos: `GET /catalog/productos/` + `GET /catalog/variantes/`, con el
 *     desglose de cada `VarianteProducto` (sku, talla, color, codigo_barras).
 *   - Materia prima: `GET /catalog/materiales/` (sin campo `color`).
 *
 * `/api/v1/catalog/` no admite escritura (`405`), por lo que esta pantalla no
 * monta modales de creación/edición ni envía POST/PUT/PATCH/DELETE.
 *
 * Nota: `ModalAjusteStock.jsx` se conserva en el código para reutilizarlo en
 * Auditoría, aunque no se monta desde esta página.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { FiltrosInventario } from "../components/FiltrosInventario";
import { NavegacionInventario } from "../components/NavegacionInventario";
import { TablaCatalogoMateriales } from "../components/TablaCatalogoMateriales";
import { TablaCatalogoProductos } from "../components/TablaCatalogoProductos";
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
  const esProductos = inv.pestana === "PRODUCTO";

  return (
    <>
      {/* ── Encabezado ─────────────────────────────────────────────── */}
      <CabeceraPagina titulo="Inventario">
        <Button variant="secondary" inline onClick={inv.recargar} loading={inv.cargando}>
          Actualizar
        </Button>
      </CabeceraPagina>

      {/* ── Subvistas del módulo ───────────────────────────────────── */}
      <NavegacionInventario />

      {/* ── Pestañas ───────────────────────────────────────────────── */}
      <div
        className="mb-5 flex gap-6 border-b border-borde"
        role="tablist"
        aria-label="Tipo de ítem"
      >
        <Pestana
          activa={esProductos}
          onClick={() => inv.cambiarPestana("PRODUCTO")}
        >
          Productos
          <span className="rounded-full bg-chip px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-texto-secundario">
            {inv.cantidadProductos}
          </span>
        </Pestana>

        <Pestana
          activa={!esProductos}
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
          categorias={inv.categorias}
          colores={inv.colores}
          mostrarColor={esProductos}
          placeholderBusqueda={
            esProductos
              ? "Código, nombre, SKU o código de barras"
              : "Código o nombre del material"
          }
        />
      </div>

      {/* ── Tabla principal ────────────────────────────────────────── */}
      {esProductos ? (
        <TablaCatalogoProductos
          productos={inv.itemsProductos}
          pagina={inv.pagina}
          setPagina={inv.setPagina}
          porPagina={inv.porPagina}
          cargando={inv.cargando}
          error={inv.error}
          onReintentar={inv.recargar}
        />
      ) : (
        <TablaCatalogoMateriales
          materiales={inv.itemsMateriales}
          pagina={inv.pagina}
          setPagina={inv.setPagina}
          porPagina={inv.porPagina}
          cargando={inv.cargando}
          error={inv.error}
          onReintentar={inv.recargar}
        />
      )}
    </>
  );
}
