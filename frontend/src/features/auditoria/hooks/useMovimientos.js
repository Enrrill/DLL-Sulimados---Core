/**
 * useMovimientos.js — Historial de movimientos de stock (solo lectura).
 *
 * Listado paginado (20/pág) con los filtros que admite el backend:
 * `tipo` (ENTRADA | SALIDA | TRANSFERENCIA), `local` y `ordering`
 * (`creado_en` / `-creado_en`).
 *
 * No existe ninguna acción de escritura aquí.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { manejarErrorHttp } from "../../../services/errores";
import {
  agregarLocal,
  extraerLocalesDeRegistros,
  opcionesLocales,
  ordenarLocales,
} from "../../../services/locales";
import { paginaVacia } from "../../../utils/paginacion";
import { listarMovimientos } from "../../inventario/api/inventarioService";
import { useCatalogosInventario } from "../../inventario/hooks/useCatalogosInventario";

const FILTROS_INICIALES = Object.freeze({
  tipo: "",
  local: "",
  ordering: "-creado_en",
});

export function useMovimientos() {
  const { locales } = useCatalogosInventario({ incluirMateriales: false });

  const [movimientos, setMovimientos] = useState([]);
  const [paginaInfo, setPaginaInfo] = useState(() => paginaVacia());
  const [pagina, setPagina] = useState(1);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  const cargar = useCallback(async () => {
    await Promise.resolve();
    setCargando(true);
    setError(null);

    try {
      const info = await listarMovimientos({
        page: pagina,
        tipo: filtros.tipo,
        local: filtros.local,
        ordering: filtros.ordering,
      });

      setMovimientos(info.results);
      setPaginaInfo(info);
    } catch (err) {
      const normalizado = manejarErrorHttp(err, {
        al404: () => {
          const hayFiltros = Object.entries(filtros).some(
            ([campo, valor]) => campo !== "ordering" && Boolean(valor)
          );
          if (hayFiltros) {
            setFiltros((previos) => ({
              ...FILTROS_INICIALES,
              ordering: previos.ordering,
            }));
            setPagina(1);
          } else if (pagina > 1) {
            setPagina(1);
          }
        },
      });

      setError(normalizado.message);
      setMovimientos([]);
      setPaginaInfo(paginaVacia());
    } finally {
      setCargando(false);
    }
  }, [pagina, filtros]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- listado remoto paginado
    cargar();
  }, [cargar, version]);

  const opcionesLocal = useMemo(() => {
    const lista = locales.map((local) => ({ ...local }));
    extraerLocalesDeRegistros(movimientos).forEach((local) =>
      agregarLocal(lista, local)
    );
    return opcionesLocales(ordenarLocales(lista));
  }, [locales, movimientos]);

  const cambiarFiltro = useCallback((campo) => {
    return (valor) => {
      setFiltros((previos) => ({ ...previos, [campo]: valor }));
      setPagina(1);
    };
  }, []);

  const limpiarFiltros = useCallback(() => {
    setFiltros(FILTROS_INICIALES);
    setPagina(1);
  }, []);

  return {
    movimientos,
    paginaInfo,
    pagina,
    setPagina,
    filtros,
    setFiltro: cambiarFiltro,
    limpiarFiltros,
    cargando,
    error,
    recargar,
    opcionesLocal,
  };
}
