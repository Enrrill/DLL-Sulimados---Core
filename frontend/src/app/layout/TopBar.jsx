/**
 * TopBar.jsx — Barra superior con el selector global de local.
 *
 * El local elegido aquí es el que consumen Inventario y Producción; Catálogo
 * es global y no depende de él.
 *
 * - Usuarios globales (`es_global` o admin): pueden elegir cualquier local o
 *   "Todos los locales".
 * - Usuarios no globales: ven su local fijo como texto.
 *
 * La lista de locales sale de `resolverLocales()` (maestro `/core/locales/`
 * con respaldo en inventario). El backend vuelve a acotar el alcance.
 */

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import { useLocalActivo } from "../../hooks/useLocalActivo";
import {
  etiquetaLocal,
  opcionesLocales,
  ordenarLocales,
  resolverLocales,
} from "../../services/locales";

const claseSelect =
  "h-9 min-w-[190px] cursor-pointer rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "transition-[border-color,box-shadow] duration-120 focus:outline-none focus:border-marca-foco focus:ring-1 focus:ring-marca-foco";

export function TopBar() {
  const queryClient = useQueryClient();
  const usuario = useAuth((s) => s.usuario);
  const localId = useLocalActivo((s) => s.localId);
  const setLocalId = useLocalActivo((s) => s.setLocalId);

  const esGlobal =
    Boolean(usuario?.es_global) || usuario?.rol === "admin";
  const localUsuario = usuario?.local_info?.nombre
    ? etiquetaLocal(usuario.local_info)
    : usuario?.local
      ? `Local ${usuario.local}`
      : "Sin local asignado";

  const [locales, setLocales] = useState([]);

  useEffect(() => {
    let vigente = true;

    if (!esGlobal) {
      // oxlint-disable-next-line react/set-state-in-effect -- limpia la lista al fijar el local del usuario
      setLocales([]);
      /* Un usuario no global trabaja siempre en su propio local. */
      setLocalId(usuario?.local ?? null);
      return undefined;
    }

    resolverLocales()
      .then((lista) => {
        if (vigente) setLocales(ordenarLocales(lista));
      })
      .catch(() => {
        if (vigente) setLocales([]);
      });

    return () => {
      vigente = false;
    };
  }, [esGlobal, usuario?.local, setLocalId]);

  const opciones = useMemo(() => opcionesLocales(locales), [locales]);

  /* Si el local guardado dejó de existir, vuelve a "Todos". */
  useEffect(() => {
    if (!esGlobal || localId == null) return;
    const existe = opciones.some(
      (opcion) => String(opcion.valor) === String(localId)
    );
    if (!existe && opciones.length > 0) setLocalId(null);
  }, [esGlobal, localId, opciones, setLocalId]);

  /* Al cambiar el local activo, invalida las queries de inventario en caché. */
  useEffect(() => {
    queryClient.invalidateQueries({ queryKey: ["inventario"] });
  }, [localId, queryClient]);

  if (!usuario) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-borde pb-4">
      <p className="text-xs font-medium tracking-[0.02em] text-texto-secundario uppercase">
        Contexto de trabajo
      </p>

      {esGlobal ? (
        <label className="flex items-center gap-2 text-sm text-texto-secundario">
          <span className="whitespace-nowrap text-xs font-medium">
            Local activo
          </span>
          <select
            value={localId ?? ""}
            onChange={(event) => setLocalId(event.target.value)}
            className={claseSelect}
            aria-label="Seleccionar local activo"
          >
            <option value="">Todos los locales</option>
            {opciones.map((opcion) => (
              <option key={opcion.valor} value={opcion.valor}>
                {opcion.etiqueta}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="flex items-center gap-2 text-sm">
          <span className="text-xs font-medium text-texto-secundario uppercase">
            Local activo
          </span>
          <span className="rounded-campo bg-chip px-2.5 py-1 font-medium text-texto">
            {localUsuario}
          </span>
        </p>
      )}
    </div>
  );
}
