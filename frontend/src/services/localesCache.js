/**
 * Caché en memoria del maestro de locales.
 *
 * Vive en un módulo sin dependencias para que `http.js` pueda limpiar la
 * sesión sin crear un ciclo de importación con `locales.js`.
 */
let cacheMaestros = null;
let solicitudMaestros = null;

export const cacheLocales = {
  get maestros() {
    return cacheMaestros;
  },
  set maestros(valor) {
    cacheMaestros = valor;
  },
  get solicitud() {
    return solicitudMaestros;
  },
  set solicitud(valor) {
    solicitudMaestros = valor;
  },
};

export function invalidarCacheLocales() {
  cacheMaestros = null;
  solicitudMaestros = null;
}
