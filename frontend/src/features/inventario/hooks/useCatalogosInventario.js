/**
 * useCatalogosInventario.js — Locales y materiales para los filtros de las
 * vistas de control del inventario.
 *
 * Reutiliza `resolverLocales()` (maestro `/core/locales/` + respaldo desde
 * inventario) y carga todas las páginas de `/catalog/materiales/` para los
 * selectores. No infiere alcance local: muestra lo que devuelve la API.
 */

import { useEffect, useMemo, useState } from "react";
import { opcionesLocales, resolverLocales } from "../../../services/locales";
import { listarMateriales } from "../../catalogo/api/catalogoService";

const MAX_PAGINAS_MATERIALES = 25;

/** Etiqueta `codigo - nombre` de un material del catálogo. */
export function etiquetaMaterial(material) {
  const codigo = material?.codigo ?? "";
  const nombre = material?.nombre ?? "";
  if (codigo && nombre) return `${codigo} - ${nombre}`;
  return nombre || codigo || `Material ${material?.id ?? ""}`;
}

/** Carga todas las páginas de materiales (con tope defensivo). */
export async function cargarTodosLosMateriales() {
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

/**
 * @param {{ incluirMateriales?: boolean }} [opciones]
 */
export function useCatalogosInventario({ incluirMateriales = true } = {}) {
  const [locales, setLocales] = useState([]);
  const [materiales, setMateriales] = useState([]);

  useEffect(() => {
    let vigente = true;

    resolverLocales()
      .then((lista) => {
        if (vigente) setLocales(lista);
      })
      .catch(() => {
        if (vigente) setLocales([]);
      });

    if (incluirMateriales) {
      cargarTodosLosMateriales()
        .then((lista) => {
          if (vigente) setMateriales(lista);
        })
        .catch(() => {
          if (vigente) setMateriales([]);
        });
    }

    return () => {
      vigente = false;
    };
  }, [incluirMateriales]);

  const opcionesLocal = useMemo(() => opcionesLocales(locales), [locales]);

  const opcionesMaterial = useMemo(
    () =>
      materiales.map((material) => ({
        valor: material.id,
        etiqueta: etiquetaMaterial(material),
      })),
    [materiales]
  );

  return {
    locales,
    materiales,
    opcionesLocal,
    opcionesMaterial,
  };
}
