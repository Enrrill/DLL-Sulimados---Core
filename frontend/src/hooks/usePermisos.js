/**
 * usePermisos.js — Permisos del usuario actual según su rol.
 *
 * Se apoya en `utils/rbac.js` y en el `usuario` que guarda `useAuth` (espejo
 * de GET /core/perfil/). Sirve para ocultar botones y menús; el backend
 * siempre valida de nuevo y puede responder 403.
 *
 * Ejemplo:
 *   const { puede, ACCIONES, esAdminOGerente } = usePermisos();
 *   {puede(ACCIONES.CREAR_LOTE) && <Button … />}
 */

import { useMemo } from "react";
import { useAuth } from "./useAuth";
import {
  ACCIONES,
  accionesDe,
  esAdminOGerente,
  esSoloLectura,
  normalizarRol,
  permisosDe,
  puede,
} from "../utils/rbac";

export function usePermisos() {
  const rol = useAuth((s) => s.usuario?.rol ?? null);

  return useMemo(() => {
    const rolNormalizado = normalizarRol(rol);
    return {
      rol: rolNormalizado,
      ACCIONES,
      puede: (accion) => puede(rolNormalizado, accion),
      permisos: permisosDe(rolNormalizado),
      acciones: accionesDe(rolNormalizado),
      esAdmin: rolNormalizado === "admin",
      esGerente: rolNormalizado === "gerente",
      esOperario: rolNormalizado === "operario",
      esVendedor: rolNormalizado === "vendedor",
      esAdminOGerente: esAdminOGerente(rolNormalizado),
      esSoloLectura: esSoloLectura(rolNormalizado),
    };
  }, [rol]);
}
