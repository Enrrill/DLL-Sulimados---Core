/**
 * StockPage.jsx — Pantalla principal de `/inventario`.
 *
 * Muestra el stock **por local** de productos terminados y materia prima:
 *   - Productos: `GET /inventory/stocks/?tipo=producto`
 *   - Materia prima: `GET /inventory/stocks/?tipo=material`
 *
 * Los usuarios no globales solo ven su local (el backend acota el queryset).
 * El catálogo maestro vive en `/catalogo` y el consumo de materiales en
 * `/produccion/materia-prima`.
 */

import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { FiltrosStock } from "../components/FiltrosStock";
import { NavegacionInventario } from "../components/NavegacionInventario";
import { TablaStock } from "../components/TablaStock";
import { useStockLocal } from "../hooks/useStockLocal";

function Pestana({ activa, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "flex items-center gap-1.5 border-b-2 pb-2.5 text-sm font-medium transition-colors duration-120 focus-visible:outline-marca " +
        (activa
          ? "border-marca text-marca"
          : "border-transparent text-texto-secundario hover:border-borde-fuerte hover:text-texto")
      }
    >
      {children}
    </button>
  );
}

export function StockPage() {
  const stock = useStockLocal();
  const esProductos = stock.tipo === "producto";

  return (
    <>
      <CabeceraPagina titulo="Inventario">
        <Button
          variant="secondary"
          inline
          onClick={stock.recargar}
          loading={stock.cargando}
        >
          Actualizar
        </Button>
      </CabeceraPagina>

      <NavegacionInventario />

      <div
        className="mb-5 flex gap-6 border-b border-borde"
        role="tablist"
        aria-label="Tipo de ítem"
      >
        <Pestana
          activa={esProductos}
          onClick={() => stock.cambiarTipo("producto")}
        >
          Productos
        </Pestana>

        <Pestana
          activa={!esProductos}
          onClick={() => stock.cambiarTipo("material")}
        >
          Materia prima
        </Pestana>
      </div>

      <FiltrosStock
        filtros={stock.filtros}
        setFiltro={stock.setFiltro}
        limpiarFiltros={stock.limpiarFiltros}
        opcionesLocal={stock.opcionesLocal}
        permitirTodos={stock.esGlobal}
      />

      <TablaStock
        filas={stock.filas}
        paginaInfo={stock.paginaInfo}
        setPagina={stock.setPagina}
        cargando={stock.cargando}
        error={stock.error}
        onReintentar={stock.recargar}
      />
    </>
  );
}
