/**
 * CatalogoPage.jsx — Catálogo maestro en modo SOLO LECTURA (Fase 1).
 *
 * Pestañas:
 *   - Productos: `GET /catalog/productos/` + `GET /catalog/variantes/`, con el
 *     desglose de cada `VarianteProducto` (sku, talla, color, codigo_barras).
 *   - Materia prima: `GET /catalog/materiales/` (sin campo `color`).
 *
 * `/api/v1/catalog/` no admite escritura (`405`) todavía, por lo que esta
 * pantalla no monta modales de creación/edición. El CRUD real (RF-10) se
 * implementa en la Fase 2.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { FiltrosCatalogo } from "../components/FiltrosCatalogo";
import { TablaCatalogoMateriales } from "../components/TablaCatalogoMateriales";
import { TablaCatalogoProductos } from "../components/TablaCatalogoProductos";
import { useCatalogo } from "../hooks/useCatalogo";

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
export function CatalogoPage() {
  const catalogo = useCatalogo();
  const esProductos = catalogo.pestana === "PRODUCTO";

  return (
    <>
      {/* ── Encabezado ─────────────────────────────────────────────── */}
      <CabeceraPagina titulo="Catálogo">
        <Button variant="secondary" inline onClick={catalogo.recargar} loading={catalogo.cargando}>
          Actualizar
        </Button>
      </CabeceraPagina>

      <p className="mb-5 text-sm text-texto-secundario">
        Definiciones maestras de productos y materia prima. El stock por local
        se consulta en Inventario y el consumo de materiales en Producción.
      </p>

      {/* ── Pestañas ───────────────────────────────────────────────── */}
      <div
        className="mb-5 flex gap-6 border-b border-borde"
        role="tablist"
        aria-label="Tipo de ítem"
      >
        <Pestana
          activa={esProductos}
          onClick={() => catalogo.cambiarPestana("PRODUCTO")}
        >
          Productos
          <span className="rounded-full bg-chip px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-texto-secundario">
            {catalogo.cantidadProductos}
          </span>
        </Pestana>

        <Pestana
          activa={!esProductos}
          onClick={() => catalogo.cambiarPestana("MATERIAL")}
        >
          Materia prima
          <span className="rounded-full bg-chip px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-texto-secundario">
            {catalogo.cantidadMateriales}
          </span>
        </Pestana>
      </div>

      {/* ── Filtros ────────────────────────────────────────────────── */}
      <div className="mb-4">
        <FiltrosCatalogo
          busqueda={catalogo.busqueda}
          setBusqueda={catalogo.setBusqueda}
          categoria={catalogo.categoria}
          setCategoria={catalogo.setCategoria}
          color={catalogo.color}
          setColor={catalogo.setColor}
          categorias={catalogo.categorias}
          colores={catalogo.colores}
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
          productos={catalogo.itemsProductos}
          pagina={catalogo.pagina}
          setPagina={catalogo.setPagina}
          porPagina={catalogo.porPagina}
          cargando={catalogo.cargando}
          error={catalogo.error}
          onReintentar={catalogo.recargar}
        />
      ) : (
        <TablaCatalogoMateriales
          materiales={catalogo.itemsMateriales}
          pagina={catalogo.pagina}
          setPagina={catalogo.setPagina}
          porPagina={catalogo.porPagina}
          cargando={catalogo.cargando}
          error={catalogo.error}
          onReintentar={catalogo.recargar}
        />
      )}
    </>
  );
}
