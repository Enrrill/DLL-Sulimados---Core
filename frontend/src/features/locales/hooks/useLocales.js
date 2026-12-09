import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAviso } from "../../../hooks/useAviso";
import { erroresPorCampo, manejarErrorHttp } from "../../../services/errores";
import { invalidarCacheLocales } from "../../../services/localesCache";
import {
  actualizarLocal,
  crearLocal,
  desactivarLocal,
  listarLocales,
  reactivarLocal,
} from "../api/localesService";

const FILTROS_INICIALES = Object.freeze({
  search: "",
  estado: "activos",
});

export function useLocales() {
  const mostrarAviso = useAviso((s) => s.mostrar);
  const queryClient = useQueryClient();

  const [locales, setLocales] = useState([]);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const [accion, setAccion] = useState(null);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  const cargar = useCallback(async () => {
    await Promise.resolve();
    setCargando(true);
    setError(null);

    try {
      setLocales(await listarLocales({ estado: filtros.estado }));
    } catch (err) {
      const normalizado = manejarErrorHttp(err);
      setError(normalizado.message);
      setLocales([]);
    } finally {
      setCargando(false);
    }
  }, [filtros.estado]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- listado remoto de locales
    cargar();
  }, [cargar, version]);

  const items = useMemo(() => {
    const q = filtros.search.trim().toLowerCase();
    if (!q) return locales;

    return locales.filter((local) =>
      [local.codigo, local.nombre, local.direccion, local.telefono, local.persona_contacto]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [locales, filtros.search]);

  const cambiarFiltro = useCallback((campo) => {
    return (valor) => setFiltros((previos) => ({ ...previos, [campo]: valor }));
  }, []);

  const limpiarFiltros = useCallback(() => setFiltros(FILTROS_INICIALES), []);

  const abrirCrear = useCallback(() => setAccion({ tipo: "crear", local: null }), []);
  const abrirEditar = useCallback((local) => setAccion({ tipo: "editar", local }), []);
  const abrirDesactivar = useCallback(
    (local) => setAccion({ tipo: "desactivar", local }),
    []
  );
  const cerrarAccion = useCallback(() => setAccion(null), []);

  const invalidar = useCallback(() => {
    invalidarCacheLocales();
    queryClient.invalidateQueries({ queryKey: ["inventario"] });
  }, [queryClient]);

  const guardar = useCallback(
    async (datos) => {
      try {
        if (accion?.local?.id) {
          await actualizarLocal(accion.local.id, datos);
          mostrarAviso("Local actualizado.", { tono: "exito" });
        } else {
          await crearLocal(datos);
          mostrarAviso("Local creado.", { tono: "exito" });
        }
        invalidar();
        cerrarAccion();
        recargar();
        return { ok: true };
      } catch (err) {
        const normalizado = manejarErrorHttp(err);
        return {
          ok: false,
          mensaje: normalizado.detalle || normalizado.message,
          errores: erroresPorCampo(normalizado.datos),
        };
      }
    },
    [accion, mostrarAviso, invalidar, cerrarAccion, recargar]
  );

  const confirmarDesactivar = useCallback(async () => {
    try {
      await desactivarLocal(accion.local.id);
      mostrarAviso("Local desactivado.", { tono: "exito" });
      invalidar();
      cerrarAccion();
      recargar();
      return { ok: true };
    } catch (err) {
      const normalizado = manejarErrorHttp(err);
      return { ok: false, mensaje: normalizado.detalle || normalizado.message };
    }
  }, [accion, mostrarAviso, invalidar, cerrarAccion, recargar]);

  const reactivar = useCallback(
    async (local) => {
      try {
        await reactivarLocal(local.id);
        mostrarAviso("Local reactivado.", { tono: "exito" });
        invalidar();
        recargar();
      } catch (err) {
        const normalizado = manejarErrorHttp(err);
        mostrarAviso(normalizado.message, { tono: "peligro" });
      }
    },
    [mostrarAviso, invalidar, recargar]
  );

  return {
    locales: items,
    total: locales.length,
    filtros,
    setFiltro: cambiarFiltro,
    limpiarFiltros,
    cargando,
    error,
    recargar,
    accion,
    abrirCrear,
    abrirEditar,
    abrirDesactivar,
    cerrarAccion,
    guardar,
    confirmarDesactivar,
    reactivar,
  };
}
