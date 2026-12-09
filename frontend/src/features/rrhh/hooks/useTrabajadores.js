import { useCallback, useEffect, useState } from "react";
import { useAviso } from "../../../hooks/useAviso";
import { useAuth } from "../../../hooks/useAuth";
import { erroresPorCampo, manejarErrorHttp } from "../../../services/errores";
import { paginaVacia } from "../../../utils/paginacion";
import { listarLocales } from "../../locales/api/localesService";
import { listarTodosLosUsuarios } from "../../usuarios/api/usuariosService";
import {
  activarTrabajador,
  actualizarTrabajador,
  crearAsignacion,
  crearTrabajador,
  desactivarAsignacion,
  desactivarTrabajador,
  listarTrabajadores,
  marcarPrincipal,
  obtenerTrabajador,
} from "../api/rrhhService";

const FILTROS_INICIALES = Object.freeze({
  search: "",
  cargo: "",
  activo: "true",
});

export function useTrabajadores() {
  const mostrarAviso = useAviso((s) => s.mostrar);
  const usuarioActual = useAuth((s) => s.usuario);
  const esAdmin = usuarioActual?.rol === "admin";

  const [trabajadores, setTrabajadores] = useState([]);
  const [paginaInfo, setPaginaInfo] = useState(() => paginaVacia());
  const [pagina, setPagina] = useState(1);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [locales, setLocales] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const [accion, setAccion] = useState(null);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let vigente = true;

    listarLocales({ estado: "activos" })
      .then((lista) => {
        if (vigente) setLocales(lista);
      })
      .catch(() => {
        if (vigente) setLocales([]);
      });

    if (esAdmin) {
      listarTodosLosUsuarios({ activo: true })
        .then((lista) => {
          if (vigente) setUsuarios(lista);
        })
        .catch(() => {
          if (vigente) setUsuarios([]);
        });
    }

    return () => {
      vigente = false;
    };
  }, [esAdmin]);

  const cargar = useCallback(async () => {
    await Promise.resolve();
    setCargando(true);
    setError(null);

    try {
      const info = await listarTrabajadores({ page: pagina, ...filtros });
      setTrabajadores(info.results);
      setPaginaInfo(info);
    } catch (err) {
      const normalizado = manejarErrorHttp(err);
      setError(normalizado.message);
      setTrabajadores([]);
      setPaginaInfo(paginaVacia());
    } finally {
      setCargando(false);
    }
  }, [pagina, filtros]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- listado remoto paginado
    cargar();
  }, [cargar, version]);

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

  const abrirCrear = useCallback(() => setAccion({ tipo: "crear", trabajador: null }), []);
  const abrirEditar = useCallback(
    (trabajador) => setAccion({ tipo: "editar", trabajador }),
    []
  );
  const abrirAsignaciones = useCallback(
    (trabajador) => setAccion({ tipo: "asignaciones", trabajador }),
    []
  );
  const abrirDesactivar = useCallback(
    (trabajador) => setAccion({ tipo: "desactivar", trabajador }),
    []
  );
  const cerrarAccion = useCallback(() => setAccion(null), []);

  const guardarTrabajador = useCallback(
    async (datos) => {
      try {
        if (accion?.trabajador?.id) {
          await actualizarTrabajador(accion.trabajador.id, datos);
          mostrarAviso("Trabajador actualizado.", { tono: "exito" });
        } else {
          await crearTrabajador(datos);
          mostrarAviso("Trabajador creado.", { tono: "exito" });
        }
        cerrarAccion();
        recargar();
        return { ok: true };
      } catch (err) {
        const normalizado = manejarErrorHttp(err);
        return {
          ok: false,
          mensaje: normalizado.detalle || normalizado.message,
          errores: erroresPorCampo(normalizado.datos),
        };
      }
    },
    [accion, mostrarAviso, cerrarAccion, recargar]
  );

  const confirmarDesactivar = useCallback(async () => {
    try {
      await desactivarTrabajador(accion.trabajador.id);
      mostrarAviso("Trabajador desactivado.", { tono: "exito" });
      cerrarAccion();
      recargar();
      return { ok: true };
    } catch (err) {
      const normalizado = manejarErrorHttp(err);
      return { ok: false, mensaje: normalizado.detalle || normalizado.message };
    }
  }, [accion, mostrarAviso, cerrarAccion, recargar]);

  const reactivar = useCallback(
    async (trabajador) => {
      try {
        await activarTrabajador(trabajador.id);
        mostrarAviso("Trabajador reactivado.", { tono: "exito" });
        recargar();
      } catch (err) {
        const normalizado = manejarErrorHttp(err);
        mostrarAviso(normalizado.message, { tono: "peligro" });
      }
    },
    [mostrarAviso, recargar]
  );

  const refrescarAsignaciones = useCallback(
    async (id) => {
      const actualizado = await obtenerTrabajador(id);
      setAccion((previo) =>
        previo?.tipo === "asignaciones" && previo.trabajador.id === id
          ? { ...previo, trabajador: actualizado }
          : previo
      );
      recargar();
      return actualizado;
    },
    [recargar]
  );

  const ejecutarAsignacion = useCallback(
    async (operacion, mensajeExito) => {
      const id = accion?.trabajador?.id;
      if (!id) return { ok: false, mensaje: "Trabajador no válido." };

      try {
        await operacion();
      } catch (err) {
        const normalizado = manejarErrorHttp(err);
        return {
          ok: false,
          mensaje: normalizado.detalle || normalizado.message,
          errores: erroresPorCampo(normalizado.datos),
        };
      }

      mostrarAviso(mensajeExito, { tono: "exito" });

      try {
        await refrescarAsignaciones(id);
      } catch {
        recargar();
      }

      return { ok: true };
    },
    [accion, refrescarAsignaciones, mostrarAviso, recargar]
  );

  const agregarAsignacion = useCallback(
    (datos) =>
      ejecutarAsignacion(
        () =>
          crearAsignacion({
            trabajador: accion.trabajador.id,
            local: datos.local,
            es_principal: datos.es_principal,
          }),
        "Local asignado."
      ),
    [accion, ejecutarAsignacion]
  );

  const reactivarAsignacion = useCallback(
    (asignacion) =>
      ejecutarAsignacion(
        () =>
          crearAsignacion({
            trabajador: accion.trabajador.id,
            local: asignacion.local,
            es_principal: asignacion.es_principal,
          }),
        "Asignación reactivada."
      ),
    [accion, ejecutarAsignacion]
  );

  const principalAsignacion = useCallback(
    (asignacion) =>
      ejecutarAsignacion(
        () => marcarPrincipal(asignacion.id),
        "Local principal actualizado."
      ),
    [ejecutarAsignacion]
  );

  const quitarAsignacion = useCallback(
    (asignacion) =>
      ejecutarAsignacion(
        () => desactivarAsignacion(asignacion.id),
        "Asignación dada de baja."
      ),
    [ejecutarAsignacion]
  );

  return {
    trabajadores,
    paginaInfo,
    pagina,
    setPagina,
    filtros,
    setFiltro: cambiarFiltro,
    limpiarFiltros,
    locales,
    usuarios,
    esAdmin,
    cargando,
    error,
    recargar,
    accion,
    abrirCrear,
    abrirEditar,
    abrirAsignaciones,
    abrirDesactivar,
    cerrarAccion,
    guardarTrabajador,
    confirmarDesactivar,
    reactivar,
    agregarAsignacion,
    reactivarAsignacion,
    principalAsignacion,
    quitarAsignacion,
  };
}
