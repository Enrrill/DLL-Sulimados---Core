/**
 * useStockLocal.js — Stock por local para `/inventario`.
 *
 * `GET /inventory/stocks/?tipo=producto|material&local=&search=`
 * devuelve una página (20) con el saldo de cada ítem en cada local.
 *
 * El backend acota automáticamente al local del usuario cuando no es global;
 * los usuarios `es_global` pueden consultar todos los locales.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../../hooks/useAuth";
import { useLocalActivo } from "../../../hooks/useLocalActivo";
import { manejarErrorHttp } from "../../../services/errores";
import {
  agregarLocal,
  extraerLocalesDeRegistros,
  opcionesLocales,
  ordenarLocales,
  resolverLocales,
} from "../../../services/locales";
import { paginaVacia } from "../../../utils/paginacion";
import { listarStocks } from "../api/inventarioService";

const FILTROS_INICIALES = Object.freeze({
  search: "",
});

export function useStockLocal({ tipoInicial = "producto" } = {}) {
  const usuario = useAuth((s) => s.usuario);
  const localActivo = useLocalActivo((s) => s.localId);
  const esGlobal = Boolean(usuario?.es_global) || usuario?.rol === "admin";

  const [tipo, setTipo] = useState(tipoInicial);
  const [filas, setFilas] = useState([]);
  const [paginaInfo, setPaginaInfo] = useState(() => paginaVacia());
  const [pagina, setPagina] = useState(1);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [locales, setLocales] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let vigente = true;

    resolverLocales()
      .then((lista) => {
        if (vigente) setLocales(lista);
      })
      .catch(() => {
        if (vigente) setLocales([]);
      });

    return () => {
      vigente = false;
    };
  }, []);

  const cargar = useCallback(async () => {
    await Promise.resolve();
    setCargando(true);
    setError(null);

    try {
      const info = await listarStocks({
        page: pagina,
        tipo,
        local: localActivo ?? "",
        search: filtros.search,
      });

      setFilas(info.results);
      setPaginaInfo(info);
    } catch (err) {
      const normalizado = manejarErrorHttp(err, {
        al404: () => {
          if (pagina > 1) setPagina(1);
        },
      });

      setError(normalizado.message);
      setFilas([]);
      setPaginaInfo(paginaVacia());
    } finally {
      setCargando(false);
    }
  }, [pagina, tipo, filtros, localActivo]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- listado remoto
    cargar();
  }, [cargar, version]);

  /* Al cambiar de local se vuelve a la primera página. */
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- reinicio de página al cambiar de contexto
    setPagina(1);
  }, [localActivo]);

  const opcionesLocal = useMemo(() => {
    const lista = locales.map((local) => ({ ...local }));
    extraerLocalesDeRegistros(filas).forEach((local) =>
      agregarLocal(lista, local)
    );

    // Un usuario no global opera un único local: el backend rechaza los demás
    // con 403, así que el selector no debe ofrecerlos.
    const visibles = esGlobal
      ? lista
      : lista.filter((local) => local.id === usuario?.local);

    return opcionesLocales(ordenarLocales(visibles.length ? visibles : lista));
  }, [locales, filas, esGlobal, usuario?.local]);

  const cambiarTipo = useCallback((nuevoTipo) => {
    setTipo(nuevoTipo);
    setPagina(1);
  }, []);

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
    /* datos */
    filas,
    paginaInfo,
    cargando,
    error,
    recargar,
    /* pestaña */
    tipo,
    cambiarTipo,
    /* filtros */
    filtros,
    setFiltro: cambiarFiltro,
    limpiarFiltros,
    opcionesLocal,
    esGlobal,
    localActivo,
    /* paginación */
    pagina,
    setPagina,
  };
}
