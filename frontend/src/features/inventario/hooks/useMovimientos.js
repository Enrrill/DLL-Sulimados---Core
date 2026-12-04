/**
 * useMovimientos.js — Historial de movimientos de stock (solo lectura).
 *
 * Listado paginado (20/pág) con filtros:
 *   `tipo_movimiento` (ENTRADA | SALIDA | TRANSFERENCIA), `local`, `material`,
 *   `variante`, `lote`, `fecha_desde`, `fecha_hasta` y `ordering`.
 *
 * El parámetro `tipo` se envía como `tipo` a la API (nombre del campo en el
 * modelo `MovimientoStock`). No existe ninguna acción de escritura aquí.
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
import { listarMovimientos } from "../api/inventarioService";
import { useCatalogosInventario } from "./useCatalogosInventario";

const FILTROS_INICIALES = Object.freeze({
  tipo_movimiento: "",
  local: "",
  material: "",
  variante: "",
  lote: "",
  fecha_desde: "",
  fecha_hasta: "",
  ordering: "-creado_en",
});

export function useMovimientos() {
  const { locales, opcionesMaterial } = useCatalogosInventario();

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
        tipo: filtros.tipo_movimiento,
        local: filtros.local,
        material: filtros.material,
        variante: filtros.variante,
        lote: filtros.lote,
        fecha_desde: filtros.fecha_desde,
        fecha_hasta: filtros.fecha_hasta,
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
    opcionesMaterial,
  };
}
