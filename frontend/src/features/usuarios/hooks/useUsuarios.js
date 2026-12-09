import { useCallback, useEffect, useState } from "react";
import { useAviso } from "../../../hooks/useAviso";
import { useAuth } from "../../../hooks/useAuth";
import { manejarErrorHttp, erroresPorCampo } from "../../../services/errores";
import { listarLocales } from "../../locales/api/localesService";
import { paginaVacia } from "../../../utils/paginacion";
import {
  activarUsuario,
  actualizarUsuario,
  crearUsuario,
  desactivarUsuario,
  listarUsuarios,
  restablecerPassword,
} from "../api/usuariosService";

const FILTROS_INICIALES = Object.freeze({
  search: "",
  rol: "",
  activo: "",
});

export function useUsuarios() {
  const mostrarAviso = useAviso((s) => s.mostrar);
  const usuarioActual = useAuth((s) => s.usuario);

  const [usuarios, setUsuarios] = useState([]);
  const [paginaInfo, setPaginaInfo] = useState(() => paginaVacia());
  const [pagina, setPagina] = useState(1);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [locales, setLocales] = useState([]);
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

    return () => {
      vigente = false;
    };
  }, []);

  const cargar = useCallback(async () => {
    await Promise.resolve();
    setCargando(true);
    setError(null);

    try {
      const info = await listarUsuarios({ page: pagina, ...filtros });
      setUsuarios(info.results);
      setPaginaInfo(info);
    } catch (err) {
      const normalizado = manejarErrorHttp(err);
      setError(normalizado.message);
      setUsuarios([]);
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

  const abrirCrear = useCallback(() => setAccion({ tipo: "crear", usuario: null }), []);
  const abrirEditar = useCallback((usuario) => setAccion({ tipo: "editar", usuario }), []);
  const abrirDesactivar = useCallback(
    (usuario) => setAccion({ tipo: "desactivar", usuario }),
    []
  );
  const abrirReset = useCallback(
    (usuario) => setAccion({ tipo: "reset", usuario }),
    []
  );
  const cerrarAccion = useCallback(() => setAccion(null), []);

  const guardar = useCallback(
    async (datos) => {
      try {
        if (accion?.usuario?.id) {
          await actualizarUsuario(accion.usuario.id, datos);
          mostrarAviso("Usuario actualizado.", { tono: "exito" });
        } else {
          await crearUsuario(datos);
          mostrarAviso("Usuario creado.", { tono: "exito" });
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
      await desactivarUsuario(accion.usuario.id);
      mostrarAviso("Usuario desactivado.", { tono: "exito" });
      cerrarAccion();
      recargar();
      return { ok: true };
    } catch (err) {
      const normalizado = manejarErrorHttp(err);
      return { ok: false, mensaje: normalizado.detalle || normalizado.message };
    }
  }, [accion, mostrarAviso, cerrarAccion, recargar]);

  const reactivar = useCallback(
    async (usuario) => {
      try {
        await activarUsuario(usuario.id);
        mostrarAviso("Usuario reactivado.", { tono: "exito" });
        recargar();
      } catch (err) {
        const normalizado = manejarErrorHttp(err);
        mostrarAviso(normalizado.message, { tono: "peligro" });
      }
    },
    [mostrarAviso, recargar]
  );

  const confirmarReset = useCallback(
    async (password) => {
      try {
        await restablecerPassword(accion.usuario.id, password);
        mostrarAviso("Contraseña restablecida.", { tono: "exito" });
        cerrarAccion();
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
    [accion, mostrarAviso, cerrarAccion]
  );

  return {
    usuarios,
    paginaInfo,
    pagina,
    setPagina,
    filtros,
    setFiltro: cambiarFiltro,
    limpiarFiltros,
    locales,
    usuarioActual,
    cargando,
    error,
    recargar,
    accion,
    abrirCrear,
    abrirEditar,
    abrirDesactivar,
    abrirReset,
    cerrarAccion,
    guardar,
    confirmarDesactivar,
    reactivar,
    confirmarReset,
  };
}
