/**
 * useLocalActivo.js — Local de trabajo seleccionado en toda la aplicación.
 *
 * Es la fuente única del filtro por sucursal para Inventario y Producción.
 * Catálogo es global y no lo usa; el consolidado de stock solo lo consultan
 * usuarios globales.
 *
 * `localId === null` significa "todos los locales". Los usuarios que no son
 * globales quedan fijados a su propio local por `TopBar`, aunque el store no
 * lo impone: el backend siempre vuelve a acotar el alcance.
 */

import { create } from "zustand";

export const useLocalActivo = create((set) => ({
  localId: null,

  /** Fija el local activo; `null` o vacío significa "todos". */
  setLocalId: (localId) =>
    set({
      localId:
        localId === null || localId === undefined || localId === ""
          ? null
          : String(localId),
    }),
}));
