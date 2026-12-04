/**
 * useValorizacion.js — Valorización del inventario (paginada).
 *
 * `GET /inventory/valorizacion/` con filtros `local`, `material_id` y
 * `moneda` (`USD` | `VES`). El total de la página se calcula con
 * `totalValorizacion()` (BigInt escalado); nunca se usa `Number()` para
 * montos.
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
import { paginaVacia } from "../../../utils/paginacion";
import { listarValorizacion, totalValorizacion } from "../api/inventarioService";
import { useCatalogosInventario } from "./useCatalogosInventario";

const FILTROS_INICIALES = Object.freeze({
  local: "",
  material: "",
  moneda: "USD",
});

export function useValorizacion() {
  const { locales, opcionesMaterial } = useCatalogosInventario();

  const [filas, setFilas] = useState([]);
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
      const info = await listarValorizacion({
        page: pagina,
        local: filtros.local,
        material_id: filtros.material,
        moneda: filtros.moneda,
      });

      setFilas(info.results);
      setPaginaInfo(info);
    } catch (err) {
      const normalizado = manejarErrorHttp(err, {
        al404: () => {
          const hayFiltros = Object.entries(filtros).some(
            ([campo, valor]) => campo !== "moneda" && Boolean(valor)
          );
          if (hayFiltros) {
            setFiltros((previos) => ({
              ...FILTROS_INICIALES,
              moneda: previos.moneda,
            }));
            setPagina(1);
          } else if (pagina > 1) {
            setPagina(1);
          }
        },
      });

      setError(normalizado.message);
      setFilas([]);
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
    extraerLocalesDeRegistros(filas).forEach((local) => agregarLocal(lista, local));
    return opcionesLocales(ordenarLocales(lista));
  }, [locales, filas]);

  const totalPagina = useMemo(
    () => totalValorizacion(filas, filtros.moneda),
    [filas, filtros.moneda]
  );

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
    filas,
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
    opcionesMaterial,
    totalPagina,
  };
}
