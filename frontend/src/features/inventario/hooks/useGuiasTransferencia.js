/**
 * useGuiasTransferencia.js — Estado y acciones de
 * `/inventario/transferencias`.
 *
 * Listado paginado (20/pág) con filtros `estado`, `local_origen`,
 * `local_destino` y rango de fechas. Acciones del contrato:
 *   - POST  /inventory/guias-transferencia/
 *   - PUT   /inventory/guias-transferencia/{id}/   (solo BORRADOR)
 *   - POST  /inventory/guias-transferencia/{id}/despachar/
 *   - POST  /inventory/guias-transferencia/{id}/recibir/
 *   - POST  /inventory/guias-transferencia/{id}/rechazar/
 *
 * No se envía `DELETE`. El detalle y la edición requieren las líneas, por eso
 * se consulta `GET .../{id}/` antes de abrir esos modales.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAviso } from "../../../hooks/useAviso";
import { manejarErrorHttp } from "../../../services/errores";
import {
  agregarLocal,
  extraerLocalesDeRegistros,
  opcionesLocales,
  ordenarLocales,
} from "../../../services/locales";
import { paginaVacia } from "../../../utils/paginacion";
import {
  listarUnidadesMedida,
  listarVariantes,
} from "../../catalogo/api/catalogoService";
import {
  actualizarGuiaTransferencia,
  crearGuiaTransferencia,
  despacharGuiaTransferencia,
  listarGuiasTransferencia,
  listarLotes,
  obtenerGuiaTransferencia,
  recibirGuiaTransferencia,
  rechazarGuiaTransferencia,
} from "../api/inventarioService";
import { useCatalogosInventario } from "./useCatalogosInventario";

const FILTROS_INICIALES = Object.freeze({
  estado: "",
  local_origen: "",
  local_destino: "",
  fecha_desde: "",
  fecha_hasta: "",
});

const MAX_PAGINAS_VARIANTES = 20;
const MAX_PAGINAS_UNIDADES = 5;
const MAX_PAGINAS_LOTES = 10;

/** Recorre las páginas de un listado normalizado hasta el tope indicado. */
async function cargarPaginasCompletas(cargarPagina, maxPaginas = 20) {
  const primera = await cargarPagina(1);
  const resultados = [...primera.results];

  let pagina = 1;
  const limite = Math.min(primera.totalPaginas, maxPaginas);

  while (pagina < limite) {
    pagina += 1;
    const siguiente = await cargarPagina(pagina);
    resultados.push(...siguiente.results);
    if (!siguiente.tieneSiguiente) break;
  }

  return resultados;
}

/** Mensaje legible de un `ErrorApi` ya normalizado. */
function mensajeDe(error) {
  return error?.detalle || error?.message || "No se pudo completar la operación.";
}

export function useGuiasTransferencia() {
  const mostrarAviso = useAviso((s) => s.mostrar);
  const { locales } = useCatalogosInventario({ incluirMateriales: false });

  const [guias, setGuias] = useState([]);
  const [paginaInfo, setPaginaInfo] = useState(() => paginaVacia());
  const [pagina, setPagina] = useState(1);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const [accion, setAccion] = useState(null);

  const [variantes, setVariantes] = useState([]);
  const [unidades, setUnidades] = useState([]);

  /* ── Listado ──────────────────────────────────────────────────── */
  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  const cargar = useCallback(async () => {
    await Promise.resolve();
    setCargando(true);
    setError(null);

    try {
      const info = await listarGuiasTransferencia({ page: pagina, ...filtros });
      setGuias(info.results);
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
      setGuias([]);
      setPaginaInfo(paginaVacia());
    } finally {
      setCargando(false);
    }
  }, [pagina, filtros]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- listado remoto paginado
    cargar();
  }, [cargar, version]);

  /* ── Catálogos del constructor de líneas ─────────────────────── */
  useEffect(() => {
    let vigente = true;

    cargarPaginasCompletas(
      (page) => listarVariantes({ page }),
      MAX_PAGINAS_VARIANTES
    )
      .then((lista) => {
        if (vigente) setVariantes(lista);
      })
      .catch(() => {
        if (vigente) setVariantes([]);
      });

    cargarPaginasCompletas(
      (page) => listarUnidadesMedida({ page }),
      MAX_PAGINAS_UNIDADES
    )
      .then((lista) => {
        if (vigente) setUnidades(lista);
      })
      .catch(() => {
        if (vigente) setUnidades([]);
      });

    return () => {
      vigente = false;
    };
  }, []);

  /** Lotes disponibles en el local de origen (para el selector de líneas). */
  const cargarLotesOrigen = useCallback(async (localId) => {
    if (!localId) return [];

    return cargarPaginasCompletas(
      (page) => listarLotes({ local: localId, page }),
      MAX_PAGINAS_LOTES
    );
  }, []);

  const opcionesLocal = useMemo(() => {
    const lista = locales.map((local) => ({ ...local }));
    extraerLocalesDeRegistros(guias).forEach((local) => agregarLocal(lista, local));
    return opcionesLocales(ordenarLocales(lista));
  }, [locales, guias]);

  /* ── Filtros ──────────────────────────────────────────────────── */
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

  /* ── Apertura de modales ──────────────────────────────────────── */
  const abrirCrear = useCallback(
    () => setAccion({ tipo: "crear", guia: null, cargando: false, error: null }),
    []
  );

  const cerrarAccion = useCallback(() => setAccion(null), []);

  /** Abre el modal y completa la guía con su detalle (líneas). */
  const abrirConDetalle = useCallback(async (tipo, guia) => {
    setAccion({ tipo, guia, cargando: true, error: null });

    try {
      const detalle = await obtenerGuiaTransferencia(guia.id);
      setAccion((previo) => {
        if (!previo || previo.tipo !== tipo || previo.guia?.id !== guia.id) {
          return previo;
        }
        return {
          ...previo,
          guia: { ...previo.guia, ...detalle },
          cargando: false,
        };
      });
    } catch (err) {
      const normalizado = manejarErrorHttp(err);
      setAccion((previo) => {
        if (!previo || previo.tipo !== tipo || previo.guia?.id !== guia.id) {
          return previo;
        }
        return { ...previo, cargando: false, error: normalizado.message };
      });
    }
  }, []);

  const abrirDetalle = useCallback(
    (guia) => abrirConDetalle("detalle", guia),
    [abrirConDetalle]
  );
  const abrirEditar = useCallback(
    (guia) => abrirConDetalle("editar", guia),
    [abrirConDetalle]
  );
  const abrirRecibir = useCallback(
    (guia) => abrirConDetalle("recibir", guia),
    [abrirConDetalle]
  );

  const abrirDespachar = useCallback(
    (guia) => setAccion({ tipo: "despachar", guia, cargando: false, error: null }),
    []
  );
  const abrirRechazar = useCallback(
    (guia) => setAccion({ tipo: "rechazar", guia, cargando: false, error: null }),
    []
  );

  /* ── Acciones ─────────────────────────────────────────────────── */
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
        const mensaje = mensajeDe(normalizado);
        mostrarAviso(mensaje, { tono: "peligro" });
        return { ok: false, mensaje };
      }
    },
    [cerrarAccion, mostrarAviso, recargar]
  );

  const crear = useCallback(
    (datos) =>
      ejecutar(
        () => crearGuiaTransferencia(datos),
        "Guía de transferencia creada correctamente."
      ).then((resultado) => {
        if (resultado.ok) setPagina(1);
        return resultado;
      }),
    [ejecutar]
  );

  const actualizar = useCallback(
    (id, datos) =>
      ejecutar(
        () => actualizarGuiaTransferencia(id, datos),
        "Guía de transferencia actualizada correctamente."
      ),
    [ejecutar]
  );

  const despachar = useCallback(
    (id) =>
      ejecutar(
        () => despacharGuiaTransferencia(id),
        "Guía despachada. El stock fue descontado del local de origen."
      ),
    [ejecutar]
  );

  const recibir = useCallback(
    (id, datos) =>
      ejecutar(
        () => recibirGuiaTransferencia(id, datos),
        "Guía recibida correctamente."
      ),
    [ejecutar]
  );

  const rechazar = useCallback(
    (id, datos) =>
      ejecutar(
        () => rechazarGuiaTransferencia(id, datos),
        "Guía rechazada correctamente."
      ),
    [ejecutar]
  );

  return {
    guias,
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
    variantes,
    unidades,
    cargarLotesOrigen,
    accion,
    abrirCrear,
    abrirDetalle,
    abrirEditar,
    abrirDespachar,
    abrirRecibir,
    abrirRechazar,
    cerrarAccion,
    crear,
    actualizar,
    despachar,
    recibir,
    rechazar,
  };
}
