/**
 * TablaCatalogoMateriales.jsx — Materia prima del catálogo (solo lectura).
 *
 * Columnas: `codigo`, `nombre`, `categoria`, `unidad_medida`, `es_continuo` y
 * `stock_minimo_global`. `Material` no tiene campo `color`.
 */

import { cantidad as formatoCantidad } from "../../../utils/formato";
import { PaginacionSimple } from "../../../components/PaginacionSimple";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm";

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

export function TablaCatalogoMateriales({
  materiales = [],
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
  const totalPaginas = Math.max(1, Math.ceil(materiales.length / porPagina));
  const paginaSegura = Math.min(Math.max(1, pagina), totalPaginas);
  const inicio = (paginaSegura - 1) * porPagina;
  const filas = materiales.slice(inicio, inicio + porPagina);

  if (cargando) {
    return (
      <div className="rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <p className="px-6 py-12 text-center text-texto-secundario">
          Cargando catálogo de materia prima…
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

  if (materiales.length === 0) {
    return (
      <div className="rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <p className="px-6 py-12 text-center text-texto-secundario">
          No se encontraron materiales con los filtros aplicados.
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
              <th className={th}>Nombre</th>
              <th className={th}>Categoría</th>
              <th className={th}>Unidad de medida</th>
              <th className={`${th} text-center`}>Continuo</th>
              <th className={`${th} text-right`}>Stock mínimo global</th>
              {puedeEscribir && (
                <th className={`${th} text-right`}>Acciones</th>
              )}
            </tr>
          </thead>

          <tbody>
            {filas.map((material) => (
              <tr
                key={material.id}
                className="border-t border-borde transition-colors duration-100 hover:bg-fondo"
              >
                <td className={`${td} font-medium whitespace-nowrap tabular-nums`}>
                  {material.codigo}
                </td>

                <td className={`${td} font-medium`}>{material.nombre}</td>

                <td className={`${td} text-texto-secundario`}>
                  {material.categoria}
                </td>

                <td className={`${td} text-texto-secundario`}>
                  {material.unidad_medida}
                </td>

                <td className={`${td} text-center`}>
                  <span
                    className={`inline-flex rounded-campo px-2 py-0.5 text-xs font-medium ${
                      material.es_continuo
                        ? "bg-marca-fondo text-marca"
                        : "bg-chip text-texto-secundario"
                    }`}
                  >
                    {material.es_continuo ? "Sí" : "No"}
                  </span>
                </td>

                <td className={`${td} text-right tabular-nums`}>
                  {material.stock_minimo_global === ""
                    ? "—"
                    : formatoCantidad(material.stock_minimo_global)}
                </td>

                {puedeEscribir && (
                  <td className={`${td} text-right whitespace-nowrap`}>
                    <BotonAccion onClick={() => onEditar?.("material", material)}>
                      Editar
                    </BotonAccion>
                    <BotonAccion
                      peligro
                      onClick={() => onEliminar?.("material", material)}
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
        total={materiales.length}
        etiquetaTotal={`${materiales.length} material(es)`}
      />
    </div>
  );
}
