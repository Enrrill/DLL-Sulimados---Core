import { queryClient } from "../app/queryClient";
import { useAuth } from "../hooks/useAuth";
import { useLocalActivo } from "../hooks/useLocalActivo";
import { invalidarCacheLocales } from "./localesCache";

/** Limpia todo el estado local de una sesión cerrada o expirada. */
export function limpiarSesion() {
  useAuth.getState().limpiarSesion();
  useLocalActivo.getState().setLocalId(null);
  invalidarCacheLocales();
  queryClient.clear();
}
