/**
 * useAlertasStock.js — Alertas de stock sin paginación.
 *
 * `GET /inventory/alertas-stock/?local=` devuelve una lista simple. El filtro
 * de severidad se aplica en memoria porque la severidad es una clasificación
 * visual derivada de `cantidad_disponible` / `cantidad_minima`.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { manejarErrorHttp } from "../../../services/errores";
import {
  agregarLocal,
  extraerLocalesDeRegistros,
  opcionesLocales,
  ordenarLocales,
} from "../../../services/locales";
import { listarAlertasStock } from "../api/inventarioService";
import { severidadAlerta } from "../utils/alertas";
import { useCatalogosInventario } from "./useCatalogosInventario";

const FILTROS_INICIALES = Object.freeze({
  local: "",
  severidad: "",
});

export function useAlertasStock() {
  const { locales } = useCatalogosInventario({ incluirMateriales: false });

  const [alertas, setAlertas] = useState([]);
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
      const lista = await listarAlertasStock({ local: filtros.local });
      setAlertas(lista);
    } catch (err) {
      const normalizado = manejarErrorHttp(err, {
        al404: () => {
          if (filtros.local) setFiltros((previos) => ({ ...previos, local: "" }));
        },
      });

      setError(normalizado.message);
      setAlertas([]);
    } finally {
      setCargando(false);
    }
  }, [filtros.local]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- listado remoto
    cargar();
  }, [cargar, version]);

  const opcionesLocal = useMemo(() => {
    const lista = locales.map((local) => ({ ...local }));
    extraerLocalesDeRegistros(alertas).forEach((local) => agregarLocal(lista, local));
    return opcionesLocales(ordenarLocales(lista));
  }, [locales, alertas]);

  const alertasFiltradas = useMemo(() => {
    if (!filtros.severidad) return alertas;
    return alertas.filter(
      (alerta) => severidadAlerta(alerta) === filtros.severidad
    );
  }, [alertas, filtros.severidad]);

  const cambiarFiltro = useCallback((campo) => {
    return (valor) => {
      setFiltros((previos) => ({ ...previos, [campo]: valor }));
    };
  }, []);

  const limpiarFiltros = useCallback(() => {
    setFiltros(FILTROS_INICIALES);
  }, []);

  return {
    alertas: alertasFiltradas,
    total: alertasFiltradas.length,
    totalSinFiltroSeveridad: alertas.length,
    filtros,
    setFiltro: cambiarFiltro,
    limpiarFiltros,
    cargando,
    error,
    recargar,
    opcionesLocal,
  };
}
