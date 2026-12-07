/**
 * TablaCatalogoAtributos.jsx — Tablas de servicios y catálogos de apoyo.
 *
 * Un solo componente renderiza las columnas de cada entidad secundaria del
 * catálogo: servicios, categorías, subcategorías, unidades de medida y tallas.
 * Las acciones de edición/baja solo se muestran si `puedeEscribir`.
 */

import { PaginacionSimple } from "../../../components/PaginacionSimple";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm";

/** Definición de columnas y vacío por entidad. */
const ESQUEMAS = {
  servicio: {
    vacio: "No hay servicios registrados.",
    columnas: [
      { titulo: "Nombre", valor: (f) => f.nombre, principal: true },
      {
        titulo: "Descripción",
        valor: (f) => f.descripcion || "—",
        secundario: true,
      },
      {
        titulo: "Unidad de medida",
        valor: (f) => f.unidad_medida || "—",
        secundario: true,
      },
    ],
  },
  categoria: {
    vacio: "No hay categorías registradas.",
    columnas: [
      { titulo: "Nombre", valor: (f) => f.nombre, principal: true },
      { titulo: "Tipo", valor: (f) => f.tipo, secundario: true },
    ],
  },
  subcategoria: {
    vacio: "No hay subcategorías registradas.",
    columnas: [
      { titulo: "Nombre", valor: (f) => f.nombre, principal: true },
      {
        titulo: "Categoría",
        valor: (f) => f.categoria_nombre || "—",
        secundario: true,
      },
    ],
  },
  unidad: {
    vacio: "No hay unidades de medida registradas.",
    columnas: [
      { titulo: "Código", valor: (f) => f.codigo, principal: true },
      { titulo: "Nombre", valor: (f) => f.nombre },
      {
        titulo: "Decimales",
        valor: (f) => (f.permite_decimales ? "Sí" : "No"),
        secundario: true,
      },
    ],
  },
  talla: {
    vacio: "No hay tallas registradas.",
    columnas: [
      { titulo: "Código", valor: (f) => f.codigo, principal: true },
      { titulo: "Nombre", valor: (f) => f.nombre },
      {
        titulo: "Orden",
        valor: (f) => f.orden ?? "—",
        secundario: true,
      },
    ],
  },
};

function BotonAccion({ children, onClick, peligro = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-campo px-2 py-1 text-xs font-medium transition-colors duration-120 hover:bg-fondo ${
        peligro ? "text-peligro" : "text-marca"
      }`}
    >
      {children}
    </button>
  );
}

export function TablaCatalogoAtributos({
  entidad,
  filas = [],
  pagina = 1,
  setPagina,
  porPagina = 20,
  cargando = false,
  error = null,
  onReintentar,
  puedeEscribir = false,
  onEditar,
  onEliminar,
}) {
  const esquema = ESQUEMAS[entidad];
  const totalPaginas = Math.max(1, Math.ceil(filas.length / porPagina));
  const paginaSegura = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = (paginaSegura - 1) * porPagina;
  const visibles = filas.slice(inicio, inicio + porPagina);

  if (cargando) {
    return (
      <div className="rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <p className="px-6 py-12 text-center text-texto-secundario">
          Cargando registros…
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

  if (!esquema || filas.length === 0) {
    return (
      <div className="rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <p className="px-6 py-12 text-center text-texto-secundario">
          {esquema?.vacio ?? "No hay registros."}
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
              {esquema.columnas.map((columna) => (
                <th key={columna.titulo} className={th}>
                  {columna.titulo}
                </th>
              ))}
              {puedeEscribir && (
                <th className={`${th} text-right`}>Acciones</th>
              )}
            </tr>
          </thead>

          <tbody>
            {visibles.map((fila) => (
              <tr
                key={fila.id}
                className="border-t border-borde transition-colors duration-100 hover:bg-fondo"
              >
                {esquema.columnas.map((columna) => (
                  <td
                    key={columna.titulo}
                    className={`${td} ${
                      columna.principal
                        ? "font-medium text-texto"
                        : columna.secundario
                          ? "text-texto-secundario"
                          : ""
                    }`}
                  >
                    {columna.valor(fila)}
                  </td>
                ))}

                {puedeEscribir && (
                  <td className={`${td} text-right whitespace-nowrap`}>
                    <BotonAccion onClick={() => onEditar?.(entidad, fila)}>
                      Editar
                    </BotonAccion>
                    <BotonAccion
                      peligro
                      onClick={() => onEliminar?.(entidad, fila)}
                    >
                      Eliminar
                    </BotonAccion>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PaginacionSimple
        pagina={paginaSegura}
        totalPaginas={totalPaginas}
        setPagina={setPagina}
        total={filas.length}
        etiquetaTotal={`${filas.length} registro(s)`}
      />
    </div>
  );
}
