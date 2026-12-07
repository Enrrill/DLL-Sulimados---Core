/**
 * TablaCatalogoProductos.jsx — Productos con desglose por variante.
 *
 * Cada fila es un `Producto` del catálogo (`codigo`, `nombre`, `descripcion`,
 * `tipo`, categoría) y muestra sus `VarianteProducto` (`sku`, `talla`, `color`
 * y `codigo_barras`). No se asume `precio`, `valor_stock` ni `unidad_medida`
 * en el producto padre: el stock de producto vive por variante.
 */

import { PaginacionSimple } from "../../../components/PaginacionSimple";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm align-top";

/** Badge del tipo de producto del catálogo. */
function BadgeTipo({ tipo }) {
  const etiquetas = {
    TERMINADO: "Terminado",
    SEMITERMINADO: "Semiterminado",
    SERVICIO: "Servicio",
  };

  return (
    <span className="inline-flex rounded-campo bg-chip px-2 py-0.5 text-xs font-medium text-texto-secundario">
      {etiquetas[tipo] ?? tipo ?? "—"}
    </span>
  );
}

/** Lista compacta de variantes de un producto. */
function DesgloseVariantes({ variantes = [] }) {
  if (variantes.length === 0) {
    return <span className="text-texto-secundario">Sin variantes registradas</span>;
  }

  return (
    <ul className="space-y-1.5">
      {variantes.map((variante) => (
        <li
          key={variante.id ?? variante.sku}
          className="rounded-campo bg-superficie-suave px-2.5 py-1.5 text-xs leading-5"
        >
          <span className="font-medium text-texto">{variante.sku}</span>
          <span className="text-borde-fuerte"> · </span>
          <span className="text-texto-secundario">
            Talla: {variante.talla || "—"}
          </span>
          <span className="text-borde-fuerte"> · </span>
          <span className="text-texto-secundario">
            Color: {variante.color || "—"}
          </span>
          <span className="text-borde-fuerte"> · </span>
          <span className="text-texto-secundario">
            Cód. barras: {variante.codigo_barras || "—"}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function TablaCatalogoProductos({
  productos = [],
  pagina = 1,
  setPagina,
  porPagina = 20,
  cargando = false,
  error = null,
  onReintentar,
}) {
  const totalPaginas = Math.max(1, Math.ceil(productos.length / porPagina));
  const paginaSegura = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = (paginaSegura - 1) * porPagina;
  const filas = productos.slice(inicio, inicio + porPagina);

  if (cargando) {
    return (
      <div className="rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <p className="px-6 py-12 text-center text-texto-secundario">
          Cargando catálogo de productos…
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
          <p className="text-peligro">{error}</p>
          {onReintentar && (
            <button
              type="button"
              onClick={onReintentar}
              className="h-9 rounded-campo border border-borde-fuerte bg-superficie px-4 text-sm font-medium hover:bg-fondo"
            >
              Reintentar
            </button>
          )}
        </div>
      </div>
    );
  }

  if (productos.length === 0) {
    return (
      <div className="rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <p className="px-6 py-12 text-center text-texto-secundario">
          No se encontraron productos con los filtros aplicados.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-borde">
              <th className={th}>Código</th>
              <th className={th}>Producto</th>
              <th className={th}>Categoría</th>
              <th className={th}>Tipo</th>
              <th className={`${th} text-right`}>Variantes</th>
              <th className={th}>Desglose por variante</th>
            </tr>
          </thead>

          <tbody>
            {filas.map((producto) => (
              <tr
                key={producto.id}
                className="border-t border-borde align-top transition-colors duration-100 hover:bg-fondo"
              >
                <td className={`${td} font-medium whitespace-nowrap tabular-nums`}>
                  {producto.codigo}
                </td>

                <td className={td}>
                  <p className="font-medium text-texto">{producto.nombre}</p>
                  {producto.descripcion && (
                    <p className="mt-0.5 max-w-[260px] text-xs leading-4 text-texto-secundario">
                      {producto.descripcion}
                    </p>
                  )}
                </td>

                <td className={`${td} text-texto-secundario`}>
                  {producto.categoria}
                </td>

                <td className={td}>
                  <BadgeTipo tipo={producto.tipo} />
                </td>

                <td className={`${td} text-right font-medium tabular-nums`}>
                  {producto.variantes.length}
                </td>

                <td className={td}>
                  <DesgloseVariantes variantes={producto.variantes} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PaginacionSimple
        pagina={paginaSegura}
        totalPaginas={totalPaginas}
        setPagina={setPagina}
        total={productos.length}
        etiquetaTotal={`${productos.length} producto(s)`}
      />
    </div>
  );
}
