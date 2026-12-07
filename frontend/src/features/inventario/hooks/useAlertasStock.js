/**
 * useAlertasStock.js — Alertas de stock sin paginación.
 *
 * `GET /inventory/alertas-stock/?local=` devuelve una lista simple. El filtro
 * de severidad se aplica en memoria porque la severidad es una clasificación
 * visual derivada de `cantidad_disponible` / `cantidad_minima`.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocalActivo } from "../../../hooks/useLocalActivo";
import { manejarErrorHttp } from "../../../services/errores";
import { listarAlertasStock } from "../api/inventarioService";
import { severidadAlerta } from "../utils/alertas";

const FILTROS_INICIALES = Object.freeze({
  severidad: "",
});

export function useAlertasStock() {
  const localActivo = useLocalActivo((s) => s.localId);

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
      const lista = await listarAlertasStock({ local: localActivo ?? "" });
      setAlertas(lista);
    } catch (err) {
      const normalizado = manejarErrorHttp(err);

      setError(normalizado.message);
      setAlertas([]);
    } finally {
      setCargando(false);
    }
  }, [localActivo]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- listado remoto
    cargar();
  }, [cargar, version]);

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
  };
}
