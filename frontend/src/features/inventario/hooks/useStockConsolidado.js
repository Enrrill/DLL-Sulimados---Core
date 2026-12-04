/**
 * useStockConsolidado.js — Stock consolidado sin paginación.
 *
 * `GET /inventory/stocks/consolidado/` devuelve una lista simple. Filtros
 * `local` y `material`; si el backend los admite, se aplican en origen.
 *
 * Solo `admin` / `gerente` (la pantalla bloquea el acceso directo).
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { manejarErrorHttp } from "../../../services/errores";
import {
  agregarLocal,
  extraerLocalesDeRegistros,
  opcionesLocales,
  ordenarLocales,
} from "../../../services/locales";
import { listarStocksConsolidado } from "../api/inventarioService";
import { useCatalogosInventario } from "./useCatalogosInventario";

const FILTROS_INICIALES = Object.freeze({
  local: "",
  material: "",
});

export function useStockConsolidado() {
  const { locales, opcionesMaterial } = useCatalogosInventario();

  const [filas, setFilas] = useState([]);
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
      const lista = await listarStocksConsolidado({
        local: filtros.local,
        material: filtros.material,
      });
      setFilas(lista);
    } catch (err) {
      const normalizado = manejarErrorHttp(err, {
        al404: () => {
          const hayFiltros = Object.values(filtros).some(Boolean);
          if (hayFiltros) setFiltros(FILTROS_INICIALES);
        },
      });

      setError(normalizado.message);
      setFilas([]);
    } finally {
      setCargando(false);
    }
  }, [filtros]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- listado remoto
    cargar();
  }, [cargar, version]);

  const opcionesLocal = useMemo(() => {
    const lista = locales.map((local) => ({ ...local }));
    extraerLocalesDeRegistros(filas).forEach((local) => agregarLocal(lista, local));
    return opcionesLocales(ordenarLocales(lista));
  }, [locales, filas]);

  const cambiarFiltro = useCallback((campo) => {
    return (valor) => {
      setFiltros((previos) => ({ ...previos, [campo]: valor }));
    };
  }, []);

  const limpiarFiltros = useCallback(() => {
    setFiltros(FILTROS_INICIALES);
  }, []);

  return {
    filas,
    filtros,
    setFiltro: cambiarFiltro,
    limpiarFiltros,
    cargando,
    error,
    recargar,
    opcionesLocal,
    opcionesMaterial,
  };
}
