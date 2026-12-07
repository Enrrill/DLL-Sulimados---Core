/**
 * useLotes.js — Estado y acciones de la pantalla `/inventario/lotes`.
 *
 * Listado paginado (20/pág) con filtros `local`, `material`, `estado` y
 * `vencimiento` (`vencido` | `vigente` | `sin_fecha`).
 *
 * Acciones (siempre POST/PATCH específicos; nunca PUT/PATCH genérico ni DELETE):
 *   - Crear lote            POST /inventory/lotes/
 *   - Entrada               POST /inventory/lotes/{id}/entrada/
 *   - Consumo               POST /inventory/lotes/{id}/consumo/
 *   - Marcar desperdicio    POST /inventory/lotes/{id}/marcar-desperdicio/
 *   - Cambiar estado        PATCH /inventory/lotes/{id}/estado/
 *
 * El RBAC se aplica en la pantalla (`usePermisos`); el backend sigue siendo la
 * autoridad final y puede responder 403.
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
  resolverLocales,
} from "../../../services/locales";
import { paginaVacia } from "../../../utils/paginacion";
import { listarMateriales } from "../../catalogo/api/catalogoService";
import {
  cambiarEstadoLote,
  crearLote,
  listarLotes,
  marcarDesperdicioLote,
  registrarConsumoLote,
  registrarEntradaLote,
} from "../api/inventarioService";

const MAX_PAGINAS_MATERIALES = 25;

const FILTROS_INICIALES = Object.freeze({
  material: "",
  estado: "",
  vencimiento: "",
});

/** Carga todas las páginas de materiales para el selector de filtro. */
async function cargarMateriales() {
  const primera = await listarMateriales({ page: 1 });
  const resultados = [...primera.results];

  let pagina = 1;
  const limite = Math.min(primera.totalPaginas, MAX_PAGINAS_MATERIALES);

  while (pagina < limite) {
    pagina += 1;
    const siguiente = await listarMateriales({ page: pagina });
    resultados.push(...siguiente.results);
    if (!siguiente.tieneSiguiente) break;
  }

  return resultados;
}

/** Etiqueta `codigo - nombre` de un material del catálogo. */
function etiquetaMaterial(material) {
  const codigo = material?.codigo ?? "";
  const nombre = material?.nombre ?? "";
  if (codigo && nombre) return `${codigo} - ${nombre}`;
  return nombre || codigo || `Material ${material?.id ?? ""}`;
}

/** Mensaje legible de un `ErrorApi` ya normalizado. */
function mensajeDe(error) {
  return error?.detalle || error?.message || "No se pudo completar la operación.";
}

export function useLotes() {
  const mostrarAviso = useAviso((s) => s.mostrar);
  const localActivo = useLocalActivo((s) => s.localId);

  const [lotes, setLotes] = useState([]);
  const [paginaInfo, setPaginaInfo] = useState(() => paginaVacia());
  const [pagina, setPagina] = useState(1);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);

  const [locales, setLocales] = useState([]);
  const [materiales, setMateriales] = useState([]);
  const [accion, setAccion] = useState(null);

  /* ── Listado ──────────────────────────────────────────────────── */
  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  const cargar = useCallback(async () => {
    await Promise.resolve();
    setCargando(true);
    setError(null);

    try {
      const info = await listarLotes({
        page: pagina,
        local: localActivo ?? "",
        ...filtros,
      });
      setLotes(info.results);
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
      setLotes([]);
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

  /* ── Catálogos de apoyo para los filtros ──────────────────────── */
  useEffect(() => {
    let vigente = true;

    resolverLocales()
      .then((lista) => {
        if (vigente) setLocales(lista);
      })
      .catch(() => {
        if (vigente) setLocales([]);
      });

    cargarMateriales()
      .then((lista) => {
        if (vigente) setMateriales(lista);
      })
      .catch(() => {
        if (vigente) setMateriales([]);
      });

    return () => {
      vigente = false;
    };
  }, []);

  const opcionesLocal = useMemo(() => {
    const lista = locales.map((local) => ({ ...local }));
    extraerLocalesDeRegistros(lotes).forEach((local) => agregarLocal(lista, local));
    return opcionesLocales(ordenarLocales(lista));
  }, [locales, lotes]);

  const opcionesMaterial = useMemo(
    () =>
      materiales.map((material) => ({
        valor: material.id,
        etiqueta: etiquetaMaterial(material),
      })),
    [materiales]
  );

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

  /* ── Acciones ─────────────────────────────────────────────────── */
  const abrirCrear = useCallback(() => setAccion({ tipo: "crear", lote: null }), []);
  const abrirEntrada = useCallback((lote) => setAccion({ tipo: "entrada", lote }), []);
  const abrirConsumo = useCallback((lote) => setAccion({ tipo: "consumo", lote }), []);
  const abrirDesperdicio = useCallback(
    (lote) => setAccion({ tipo: "desperdicio", lote }),
    []
  );
  const abrirEstado = useCallback((lote) => setAccion({ tipo: "estado", lote }), []);
  const cerrarAccion = useCallback(() => setAccion(null), []);

  /** Ejecuta una acción y muestra el error del backend si falla. */
  const ejecutar = useCallback(
    async (operacion, mensajeExito) => {
      try {
        await operacion();
        mostrarAviso(mensajeExito, { tono: "exito" });
        cerrarAccion();
        recargar();
        return { ok: true };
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
        () => crearLote(datos),
        `Lote "${datos.numero_lote}" creado correctamente.`
      ).then((resultado) => {
        if (resultado.ok) setPagina(1);
        return resultado;
      }),
    [ejecutar]
  );

  const registrarEntrada = useCallback(
    (id, datos) =>
      ejecutar(
        () => registrarEntradaLote(id, datos),
        "Entrada registrada correctamente."
      ),
    [ejecutar]
  );

  const registrarConsumo = useCallback(
    (id, datos) =>
      ejecutar(
        () => registrarConsumoLote(id, datos),
        "Consumo registrado correctamente."
      ),
    [ejecutar]
  );

  const marcarDesperdicio = useCallback(
    (id, datos) =>
      ejecutar(
        () => marcarDesperdicioLote(id, datos),
        "Lote marcado como desperdicio."
      ),
    [ejecutar]
  );

  const cambiarEstado = useCallback(
    (id, estado) =>
      ejecutar(
        () => cambiarEstadoLote(id, estado),
        `Estado del lote actualizado a ${estado}.`
      ),
    [ejecutar]
  );

  return {
    lotes,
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
    abrirEntrada,
    abrirConsumo,
    abrirDesperdicio,
    abrirEstado,
    cerrarAccion,
    crear,
    registrarEntrada,
    registrarConsumo,
    marcarDesperdicio,
    cambiarEstado,
  };
}
