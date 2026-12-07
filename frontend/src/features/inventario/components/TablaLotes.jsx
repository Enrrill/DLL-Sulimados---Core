/**
 * TablaLotes.jsx — Listado paginado de lotes del inventario.
 *
 * Columnas: número de lote, material (código + nombre), local, continuo,
 * longitud inicial/actual (solo materiales continuos), costo + moneda, fecha
 * de ingreso, vencimiento/`es_vencido`, estado y motivo de desperdicio.
 *
 * Las acciones se muestran solo si el rol las permite (RBAC). `vendedor`
 * queda en modo lectura; `operario` puede entrada/consumo; `admin`/`gerente`
 * administran desperdicio y estado.
 */

import { BadgeEstadoLote } from "./BadgeEstadoLote";
import { PaginacionSimple } from "../../../components/PaginacionSimple";

const th =
  "px-4 py-2.5 text-left text-xs font-medium text-texto-secundario whitespace-nowrap bg-superficie-suave";
const td = "px-4 py-3 text-sm align-top";

const botonAccion =
  "h-7 cursor-pointer rounded-campo border border-borde-fuerte bg-superficie px-2 text-xs font-medium text-texto " +
  "transition-colors duration-120 hover:enabled:bg-fondo focus-visible:outline-marca " +
  "disabled:cursor-default disabled:opacity-40";

const botonPeligro =
  "h-7 cursor-pointer rounded-campo border border-peligro/40 bg-peligro-fondo px-2 text-xs font-medium text-peligro " +
  "transition-colors duration-120 hover:enabled:bg-peligro/10 focus-visible:outline-peligro";

/** Formatea un decimal string sin asumir precisión monetaria. */
function decimal(valor, maximo = 4) {
  if (valor === null || valor === undefined || valor === "") return "—";
  const numero = Number(valor);
  if (Number.isNaN(numero)) return String(valor);
  return numero.toLocaleString("es-VE", {
    maximumFractionDigits: maximo,
  });
}

/** Fecha ISO (`YYYY-MM-DD…`) recortada al día. */
function fecha(valor) {
  return valor ? String(valor).slice(0, 10) : "—";
}

/** Código del material (campo plano o relación anidada). */
function materialCodigo(lote) {
  if (lote.material_codigo) return lote.material_codigo;
  if (lote.material && typeof lote.material === "object") {
    return lote.material.codigo ?? "—";
  }
  return "—";
}

/** Nombre del material (campo plano o relación anidada). */
function materialNombre(lote) {
  if (lote.material_nombre) return lote.material_nombre;
  if (lote.material && typeof lote.material === "object") {
    return lote.material.nombre ?? "—";
  }
  return "—";
}

/** Código del local (campo plano o relación anidada). */
function localCodigo(lote) {
  if (lote.local_codigo) return lote.local_codigo;
  if (lote.local && typeof lote.local === "object") {
    return lote.local.codigo ?? "—";
  }
  return "—";
}

/** Indica si el lote corresponde a un material continuo. */
function esContinuo(lote) {
  if (typeof lote.es_continuo === "boolean") return lote.es_continuo;
  if (lote.material && typeof lote.material === "object") {
    return Boolean(lote.material.es_continuo);
  }
  return false;
}

/** True si el lote está vencido (campo del backend o fecha pasada). */
function estaVencido(lote) {
  if (typeof lote.es_vencido === "boolean") return lote.es_vencido;
  if (!lote.fecha_vencimiento) return false;

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const vencimiento = new Date(`${String(lote.fecha_vencimiento).slice(0, 10)}T00:00:00`);
  return vencimiento < hoy;
}

export function TablaLotes({
  lotes = [],
  paginaInfo,
  setPagina,
  cargando = false,
  error = null,
  onReintentar,
  puedeEntrada = false,
  puedeConsumo = false,
  puedeDesperdicio = false,
  puedeEstado = false,
  onEntrada,
  onConsumo,
  onDesperdicio,
  onEstado,
}) {
  const mostrarAcciones =
    puedeEntrada || puedeConsumo || puedeDesperdicio || puedeEstado;

  if (cargando) {
    return (
      <div className="rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <p className="px-6 py-12 text-center text-texto-secundario">
          Cargando lotes…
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

  if (lotes.length === 0) {
    return (
      <div className="rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
        <p className="px-6 py-12 text-center text-texto-secundario">
          No se encontraron lotes con los filtros aplicados.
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
              <th className={th}>N° lote</th>
              <th className={th}>Material</th>
              <th className={th}>Local</th>
              <th className={`${th} text-center`}>Continuo</th>
              <th className={th}>Longitud inicial / actual</th>
              <th className={`${th} text-right`}>Costo unitario</th>
              <th className={th}>Ingreso</th>
              <th className={th}>Vencimiento</th>
              <th className={th}>Estado</th>
              <th className={th}>Motivo de desperdicio</th>
              {mostrarAcciones && <th className={`${th} text-center`}>Acciones</th>}
            </tr>
          </thead>

          <tbody>
            {lotes.map((lote) => {
              const continuo = esContinuo(lote);
              const vencido = estaVencido(lote);
              const bloqueado = lote.estado === "VENCIDO" || lote.estado === "DESPERDICIO";
              const esDesperdicio = lote.estado === "DESPERDICIO";

              return (
                <tr
                  key={lote.id}
                  className="border-t border-borde align-top transition-colors duration-100 hover:bg-fondo"
                >
                  <td className={`${td} font-medium whitespace-nowrap tabular-nums`}>
                    {lote.numero_lote ?? "—"}
                  </td>

                  <td className={td}>
                    <p className="font-medium text-texto">{materialCodigo(lote)}</p>
                    <p className="mt-0.5 max-w-[220px] text-xs leading-4 text-texto-secundario">
                      {materialNombre(lote)}
                    </p>
                  </td>

                  <td className={`${td} whitespace-nowrap tabular-nums text-texto-secundario`}>
                    {localCodigo(lote)}
                  </td>

                  <td className={`${td} text-center`}>
                    <span
                      className={`inline-flex rounded-campo px-2 py-0.5 text-xs font-medium ${
                        continuo
                          ? "bg-marca-fondo text-marca"
                          : "bg-chip text-texto-secundario"
                      }`}
                    >
                      {continuo ? "Sí" : "No"}
                    </span>
                  </td>

                  <td className={`${td} whitespace-nowrap tabular-nums`}>
                    {continuo ? (
                      <span>
                        {decimal(lote.longitud_inicial)}
                        <span className="text-texto-secundario"> / </span>
                        {decimal(lote.longitud_actual)}
                      </span>
                    ) : (
                      <span className="text-texto-secundario">—</span>
                    )}
                  </td>

                  <td className={`${td} whitespace-nowrap text-right tabular-nums`}>
                    <span className="font-medium">{decimal(lote.costo_unitario, 2)}</span>
                    <span className="ml-1 text-xs text-texto-secundario">
                      {lote.moneda ?? "USD"}
                    </span>
                  </td>

                  <td className={`${td} whitespace-nowrap tabular-nums text-texto-secundario`}>
                    {fecha(lote.fecha_ingreso)}
                  </td>

                  <td className={`${td} whitespace-nowrap tabular-nums`}>
                    <span className="block">{fecha(lote.fecha_vencimiento)}</span>
                    {vencido && (
                      <span className="mt-1 inline-flex rounded-campo bg-peligro-fondo px-2 py-0.5 text-[11px] font-semibold text-peligro">
                        Vencido
                      </span>
                    )}
                  </td>

                  <td className={td}>
                    <BadgeEstadoLote estado={lote.estado} />
                  </td>

                  <td className={`${td} max-w-[220px] text-texto-secundario`}>
                    {esDesperdicio
                      ? lote.motivo_desperdicio || "Sin motivo registrado"
                      : "—"}
                  </td>

                  {mostrarAcciones && (
                    <td className={td}>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {puedeEntrada && (
                          <button
                            type="button"
                            onClick={() => onEntrada?.(lote)}
                            className={botonAccion}
                            title="Registrar entrada"
                          >
                            Entrada
                          </button>
                        )}

                        {puedeConsumo && (
                          <button
                            type="button"
                            onClick={() => onConsumo?.(lote)}
                            disabled={bloqueado}
                            className={botonAccion}
                            title={
                              bloqueado
                                ? "No se puede consumir un lote vencido o en desperdicio"
                                : "Registrar consumo"
                            }
                          >
                            Consumo
                          </button>
                        )}

                        {puedeDesperdicio && !esDesperdicio && (
                          <button
                            type="button"
                            onClick={() => onDesperdicio?.(lote)}
                            className={botonPeligro}
                            title="Marcar lote como desperdicio"
                          >
                            Desperdicio
                          </button>
                        )}

                        {puedeEstado && !esDesperdicio && (
                          <button
                            type="button"
                            onClick={() => onEstado?.(lote)}
                            className={botonAccion}
                            title="Cambiar estado del lote"
                          >
                            Estado
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <PaginacionSimple
        pagina={paginaInfo?.pagina ?? 1}
        totalPaginas={paginaInfo?.totalPaginas ?? 1}
        setPagina={setPagina}
        total={paginaInfo?.count ?? 0}
        etiquetaTotal={`${paginaInfo?.count ?? 0} lote(s)`}
      />
    </div>
  );
}
