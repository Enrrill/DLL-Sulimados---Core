/**
 * useNivelesMinimos.js — Estado y acciones de `/inventario/niveles-minimos`.
 *
 * Listado paginado (20/pág) con filtros `local` y `material`.
 * CRUD habilitado solo para `admin` / `gerente`:
 *   - POST   /inventory/niveles-minimos/
 *   - PATCH  /inventory/niveles-minimos/{id}/
 *   - DELETE /inventory/niveles-minimos/{id}/
 *
 * El backend responde `400` si ya existe un nivel para el mismo `material` en
 * el `local` (restricción única). El mensaje se muestra tal cual en el modal.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAviso } from "../../../hooks/useAviso";
import { useLocalActivo } from "../../../hooks/useLocalActivo";
import { manejarErrorHttp } from "../../../services/errores";
import {
  agregarLocal,
  extraerLocalesDeRegistros,
  opcionesLocales,
  ordenarLocales,
} from "../../../services/locales";
import { paginaVacia } from "../../../utils/paginacion";
import {
  actualizarNivelMinimo,
  crearNivelMinimo,
  eliminarNivelMinimo,
  listarNivelesMinimos,
} from "../api/inventarioService";
import { useCatalogosInventario } from "./useCatalogosInventario";

const FILTROS_INICIALES = Object.freeze({
  material: "",
});

/** Mensaje claro para el `400` de duplicado material + local. */
function mensajeDeError(normalizado) {
  const detalle = normalizado?.detalle || normalizado?.message || "";

  if (
    normalizado?.status === 400 &&
    /unique|único|unico|ya existe|already exists|duplicad|duplicate/i.test(detalle)
  ) {
    return `Ya existe un nivel mínimo para ese material en este local. ${detalle}`.trim();
  }

  return detalle || "No se pudo completar la operación.";
}

export function useNivelesMinimos() {
  const mostrarAviso = useAviso((s) => s.mostrar);
  const localActivo = useLocalActivo((s) => s.localId);
  const { locales, opcionesMaterial } = useCatalogosInventario();

  const [niveles, setNiveles] = useState([]);
  const [paginaInfo, setPaginaInfo] = useState(() => paginaVacia());
  const [pagina, setPagina] = useState(1);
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
      const info = await listarNivelesMinimos({
        page: pagina,
        local: localActivo ?? "",
        ...filtros,
      });
      setNiveles(info.results);
      setPaginaInfo(info);
    } catch (err) {
      const normalizado = manejarErrorHttp(err, {
        al404: () => {
          const hayFiltros = Object.values(filtros).some(Boolean);
          if (hayFiltros) {
            setFiltros(FILTROS_INICIALES);
            setPagina(1);
          } else if (pagina > 1) {
            setPagina(1);
          }
        },
      });

      setError(normalizado.message);
      setNiveles([]);
      setPaginaInfo(paginaVacia());
    } finally {
      setCargando(false);
    }
  }, [pagina, filtros, localActivo]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- listado remoto paginado
    cargar();
  }, [cargar, version]);

  /* Al cambiar de local se vuelve a la primera página. */
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- reinicio de página al cambiar de contexto
    setPagina(1);
  }, [localActivo]);

  const opcionesLocal = useMemo(() => {
    const lista = locales.map((local) => ({ ...local }));
    extraerLocalesDeRegistros(niveles).forEach((local) => agregarLocal(lista, local));
    return opcionesLocales(ordenarLocales(lista));
  }, [locales, niveles]);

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

  const abrirCrear = useCallback(() => setAccion({ tipo: "crear", nivel: null }), []);
  const abrirEditar = useCallback(
    (nivel) => setAccion({ tipo: "editar", nivel }),
    []
  );
  const abrirEliminar = useCallback(
    (nivel) => setAccion({ tipo: "eliminar", nivel }),
    []
  );
  const cerrarAccion = useCallback(() => setAccion(null), []);

  /** Ejecuta una acción y devuelve `{ ok, mensaje }` para los modales. */
  const ejecutar = useCallback(
    async (operacion, mensajeExito) => {
      try {
        await operacion();
        mostrarAviso(mensajeExito, { tono: "exito" });
        cerrarAccion();
        recargar();
        return { ok: true, mensaje: "" };
      } catch (err) {
        const normalizado = manejarErrorHttp(err);
        const mensaje = mensajeDeError(normalizado);
        mostrarAviso(mensaje, { tono: "peligro" });
        return { ok: false, mensaje };
      }
    },
    [cerrarAccion, mostrarAviso, recargar]
  );

  const crear = useCallback(
    (datos) =>
      ejecutar(
        () => crearNivelMinimo(datos),
        "Nivel mínimo creado correctamente."
      ).then((resultado) => {
        if (resultado.ok) setPagina(1);
        return resultado;
      }),
    [ejecutar]
  );

  const actualizar = useCallback(
    (id, datos) =>
      ejecutar(
        () => actualizarNivelMinimo(id, datos),
        "Nivel mínimo actualizado correctamente."
      ),
    [ejecutar]
  );

  const eliminar = useCallback(
    (id) =>
      ejecutar(
        () => eliminarNivelMinimo(id),
        "Nivel mínimo eliminado correctamente."
      ),
    [ejecutar]
  );

  return {
    niveles,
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
    accion,
    abrirCrear,
    abrirEditar,
    abrirEliminar,
    cerrarAccion,
    crear,
    actualizar,
    eliminar,
  };
}
