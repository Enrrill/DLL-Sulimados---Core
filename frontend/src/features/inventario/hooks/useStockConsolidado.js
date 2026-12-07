/**
 * useStockConsolidado.js — Stock consolidado sin paginación.
 *
 * `GET /inventory/stocks/consolidado/` devuelve una lista simple y no admite
 * filtros de consulta. El filtrado, si se necesita, se hace en el cliente.
 *
 * Solo `admin` / `gerente` (la pantalla bloquea el acceso directo).
 */

import { useCallback, useEffect, useState } from "react";
import { manejarErrorHttp } from "../../../services/errores";
import { listarStocksConsolidado } from "../api/inventarioService";

export function useStockConsolidado() {
  const [filas, setFilas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  const cargar = useCallback(async () => {
    await Promise.resolve();
    setCargando(true);
    setError(null);

    try {
      const lista = await listarStocksConsolidado();
      setFilas(lista);
    } catch (err) {
      const normalizado = manejarErrorHttp(err);
      setError(normalizado.message);
      setFilas([]);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- listado remoto
    cargar();
  }, [cargar, version]);

  return {
    filas,
    cargando,
    error,
    recargar,
  };
}
