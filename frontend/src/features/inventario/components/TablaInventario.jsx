/**
 * TablaInventario.jsx — Tabla principal del módulo de Inventario.
 *
 * Muestra el listado paginado de productos o materias primas con:
 *   - Columnas: Id · Descripción · Categoría · Color · Cantidad · Precio · Valor en stock · Acciones
 *   - Badge visual de nivel de stock (BadgeStock).
 *   - Punto de color (ColorDot).
 *   - Valor total dinámico en el pie de tabla.
 *   - Paginación con botones ← / → e indicador "página / total".
 *
 * Props:
 *   items         : array   — ítems ya filtrados (todos, no paginados)
 *   valorTotal    : number | string — total precalculado opcional desde la API
 *   porPagina     : number  — filas por página (default 10)
 *   pagina        : number  — página actual (1-based)
 *   setPagina     : fn
 *   onEditar      : fn(item) — callback al presionar ✏️
 *   onEliminar    : fn(item) — callback al presionar 🗑️
 */

import { dinero } from "../../../utils/formato";
import { BadgeStock } from "./BadgeStock";
import { ColorDot } from "./ColorDot";

/** Clases reutilizables para celdas de tabla */
const th = "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm";

export function TablaInventario({
  items,
  valorTotal: valorTotalApi,
  porPagina = 10,
  pagina,
  setPagina,
  onEditar,
  onEliminar,
}) {
  const totalPaginas = Math.max(1, Math.ceil(items.length / porPagina));

  /* ── Ajusta la página si queda fuera de rango tras un filtro ── */
  const paginaSegura = Math.min(pagina, totalPaginas);
  const inicio       = (paginaSegura - 1) * porPagina;
  const itemsPagina  = items.slice(inicio, inicio + porPagina);

  /* ── Valor total: usa el total de la API o suma `valor_stock` ya provisto por la API ── */
  const valorTotal =
    valorTotalApi ??
    items.reduce(
      (acc, item) =>
        acc + Number(item.valor_stock ?? item.valor_en_stock ?? 0),
      0
    );

  /* ── Estado vacío ── */
  if (items.length === 0) {
    return (
      <div className="rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <p className="px-6 py-12 text-center text-texto-secundario">
          No se encontraron ítems con los filtros aplicados.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
      {/* ── Tabla ──────────────────────────────────────────────────── */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-borde">
              <th className={`${th} w-10 text-center`}>Id</th>
              <th className={th}>Descripción</th>
              <th className={th}>Categoría</th>
              <th className={th}>Color</th>
              <th className={`${th} text-right`}>Cantidad</th>
              <th className={`${th} text-right`}>Precio</th>
              <th className={`${th} text-right`}>Valor en stock</th>
              <th className={`${th} text-center`}>Acciones</th>
            </tr>
          </thead>

          <tbody>
            {itemsPagina.map((item, idx) => {
              const valorStock = item.valor_stock ?? item.valor_en_stock ?? 0;

              return (
                <tr
                  key={item.id}
                  className="border-t border-borde transition-colors duration-100 hover:bg-fondo"
                >
                  {/* Id correlativo en la página actual */}
                  <td className={`${td} text-center tabular-nums text-texto-secundario`}>
                    {inicio + idx + 1}
                  </td>

                  {/* Descripción */}
                  <td className={`${td} font-medium max-w-[220px] truncate`}>
                    {item.descripcion || "—"}
                  </td>

                  {/* Categoría */}
                  <td className={`${td} text-texto-secundario`}>
                    {item.categoria}
                  </td>

                  {/* Color con punto visual */}
                  <td className={td}>
                    <ColorDot hex={item.color_hex} nombre={item.color} />
                  </td>

                  {/* Cantidad + badge de nivel de stock */}
                  <td className={`${td} text-right`}>
                    <BadgeStock
                      cantidad={item.cantidad}
                      stockMinimo={item.stock_minimo}
                      unidadMedida={item.unidad_medida}
                    />
                  </td>

                  {/* Precio unitario */}
                  <td className={`${td} text-right tabular-nums`}>
                    {dinero(item.precio)}
                  </td>

                  {/* Valor en stock */}
                  <td className={`${td} text-right tabular-nums font-medium`}>
                    {dinero(valorStock)}
                  </td>

                  {/* Acciones: editar y eliminar */}
                  <td className={`${td} text-center`}>
                    <div className="flex items-center justify-center gap-1">
                      {/* Botón Editar */}
                      <button
                        type="button"
                        onClick={() => onEditar(item)}
                        aria-label={`Editar ${item.descripcion}`}
                        title="Editar"
                        className="grid size-8 place-items-center rounded-campo text-texto-secundario transition-colors duration-120 hover:bg-marca-fondo hover:text-marca focus-visible:outline-marca"
                      >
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
                        >
                          <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>

                      {/* Botón Eliminar */}
                      <button
                        type="button"
                        onClick={() => onEliminar(item)}
                        aria-label={`Eliminar ${item.descripcion}`}
                        title="Eliminar"
                        className="grid size-8 place-items-center rounded-campo text-texto-secundario transition-colors duration-120 hover:bg-peligro-fondo hover:text-peligro focus-visible:outline-peligro"
                      >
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
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14H6L5 6" />
                          <path d="M10 11v6M14 11v6" />
                          <path d="M9 6V4h6v2" />
                        </svg>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Pie de tabla: valor total + paginación ──────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borde px-5 py-3">
        {/* Valor total dinámico */}
        <p className="text-sm font-medium text-texto">
          Valor total:{" "}
          <span className="font-semibold tabular-nums text-marca">
            {dinero(valorTotal)}
          </span>
        </p>

        {/* Controles de paginación */}
        {totalPaginas > 1 && (
          <nav aria-label="Paginación" className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPagina((p) => Math.max(1, p - 1))}
              disabled={paginaSegura === 1}
              aria-label="Página anterior"
              className="grid size-8 place-items-center rounded-campo border border-borde text-texto-secundario transition-colors duration-120 hover:enabled:bg-fondo disabled:cursor-default disabled:opacity-40"
            >
              <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>

            <span className="min-w-[52px] text-center text-sm tabular-nums text-texto-secundario">
              {paginaSegura}/{totalPaginas}
            </span>

            <button
              type="button"
              onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
              disabled={paginaSegura === totalPaginas}
              aria-label="Página siguiente"
              className="grid size-8 place-items-center rounded-campo border border-borde text-texto-secundario transition-colors duration-120 hover:enabled:bg-fondo disabled:cursor-default disabled:opacity-40"
            >
              <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
