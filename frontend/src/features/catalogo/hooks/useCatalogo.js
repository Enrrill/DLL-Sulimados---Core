/**
 * useCatalogo.js — Estado y CRUD del catálogo maestro (RF-10).
 *
 * Carga todas las entidades del catálogo (productos con sus variantes,
 * materiales, servicios y catálogos de apoyo) y expone las acciones de alta,
 * edición y baja lógica para `admin` / `gerente`.
 *
 * El backend aplica la autoridad real: la lectura está abierta a todos los
 * roles y la escritura responde `403` para `operario` y `vendedor`.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAviso } from "../../../hooks/useAviso";
import { manejarErrorHttp } from "../../../services/errores";
import {
  actualizarRecurso,
  crearRecurso,
  eliminarRecurso,
  listarCategorias,
  listarMateriales,
  listarProductos,
  listarServicios,
  listarSubcategorias,
  listarTallas,
  listarUnidadesMedida,
  listarVariantes,
} from "../api/catalogoService";

export const POR_PAGINA_CATALOGO = 20;

/** Tope defensivo al recorrer páginas del catálogo (20 × 25 = 500 filas). */
const MAX_PAGINAS = 25;

/** Recorre todas las páginas de un listado del catálogo. */
async function cargarTodasLasPaginas(listar, filtros = {}) {
  const primera = await listar({ ...filtros, page: 1 });
  const resultados = [...primera.results];

  let pagina = 1;
  const limite = Math.min(primera.totalPaginas, MAX_PAGINAS);

  while (pagina < limite && primera.tieneSiguiente !== false) {
    pagina += 1;
    const siguiente = await listar({ ...filtros, page: pagina });
    resultados.push(...siguiente.results);
    if (!siguiente.tieneSiguiente) break;
  }

  return resultados;
}

/* ───────────────────────── Normalizadores ───────────────────────── */

/** Id de una relación que puede venir como objeto o como id plano. */
function idRelacion(valor, respaldo = null) {
  if (valor && typeof valor === "object") return valor.id ?? respaldo;
  return valor ?? respaldo;
}

/** Nombre de categoría raíz de un producto. */
function categoriaDeProducto(producto) {
  return producto?.categoria_nombre ?? "—";
}

/** Nombre de subcategoría de un producto. */
function subcategoriaDeProducto(producto) {
  return producto?.subcategoria_nombre ?? "—";
}

/** Nombre de categoría de un material. */
function categoriaDeMaterial(material) {
  return material?.categoria_nombre ?? "—";
}

/** Etiqueta legible de una unidad de medida (`codigo - nombre` o texto). */
function etiquetaUnidad(unidad) {
  if (!unidad) return "—";
  if (typeof unidad === "string") return unidad;
  if (typeof unidad === "object") {
    const codigo = unidad.codigo ?? "";
    const nombre = unidad.nombre ?? "";
    if (codigo && nombre) return `${codigo} - ${nombre}`;
    return nombre || codigo || "—";
  }
  return "—";
}

/** Etiqueta legible de una talla (`nombre` o `codigo`). */
function etiquetaTalla(talla) {
  if (!talla) return "—";
  if (typeof talla === "string") return talla;
  if (typeof talla === "object") {
    return talla.nombre ?? talla.codigo ?? "—";
  }
  return "—";
}

/** Normaliza una variante para la tabla y el formulario de edición. */
function normalizarVariante(variante) {
  return {
    id: variante.id,
    producto_id: idRelacion(variante.producto, variante.producto_id),
    sku: variante.sku ?? "—",
    talla_id: idRelacion(variante.talla, variante.talla_id),
    talla: variante.talla_codigo ?? etiquetaTalla(variante.talla),
    color: variante.color ?? "",
    codigo_barras: variante.codigo_barras ?? "",
  };
}

/** Normaliza un producto con su lista de variantes. */
function normalizarProducto(producto, variantes) {
  return {
    id: producto.id,
    codigo: producto.codigo ?? "—",
    nombre: producto.nombre ?? "—",
    descripcion: producto.descripcion ?? "",
    tipo: producto.tipo ?? "TERMINADO",
    subcategoria_id: idRelacion(producto.subcategoria, producto.subcategoria_id),
    subcategoria: subcategoriaDeProducto(producto),
    categoria: categoriaDeProducto(producto),
    variantes,
  };
}

/** Normaliza un material sin asumir `color`. */
function normalizarMaterial(material) {
  return {
    id: material.id,
    codigo: material.codigo ?? "—",
    nombre: material.nombre ?? "—",
    categoria_id: idRelacion(material.categoria, material.categoria_id),
    categoria: categoriaDeMaterial(material),
    unidad_medida_id: idRelacion(
      material.unidad_medida,
      material.unidad_medida_id
    ),
    unidad_medida:
      material.unidad_codigo ?? etiquetaUnidad(material.unidad_medida),
    es_continuo: Boolean(material.es_continuo),
    stock_minimo_global:
      material.stock_minimo_global === null ||
      material.stock_minimo_global === undefined
        ? ""
        : String(material.stock_minimo_global),
  };
}

/** Normaliza un servicio para tabla y edición. */
function normalizarServicio(servicio) {
  return {
    id: servicio.id,
    nombre: servicio.nombre ?? "—",
    descripcion: servicio.descripcion ?? "",
    unidad_medida_id: idRelacion(
      servicio.unidad_medida,
      servicio.unidad_medida_id
    ),
    unidad_medida:
      servicio.unidad_codigo ?? etiquetaUnidad(servicio.unidad_medida),
  };
}

/** Texto plano para la búsqueda de productos (incluye variantes). */
function textoProducto(producto) {
  return [
    producto.codigo,
    producto.nombre,
    producto.descripcion,
    producto.categoria,
    producto.subcategoria,
    ...producto.variantes.flatMap((variante) => [
      variante.sku,
      variante.talla,
      variante.color,
      variante.codigo_barras,
    ]),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/** Texto plano para la búsqueda de materiales. */
function textoMaterial(material) {
  return [
    material.codigo,
    material.nombre,
    material.categoria,
    material.unidad_medida,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/** Texto plano para la búsqueda de servicios y atributos. */
function textoSimple(item, campos = []) {
  return campos
    .map((campo) => item?.[campo])
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/* ────────────────────────────── Hook ────────────────────────────── */

export function useCatalogo() {
  const mostrarAviso = useAviso((s) => s.mostrar);

  const [productos, setProductos] = useState([]);
  const [materiales, setMateriales] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [subcategorias, setSubcategorias] = useState([]);
  const [unidades, setUnidades] = useState([]);
  const [tallas, setTallas] = useState([]);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [pestana, setPestana] = useState("PRODUCTO");
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("");
  const [color, setColor] = useState("");
  const [pagina, setPagina] = useState(1);
  const [accion, setAccion] = useState(null);

  const cargar = useCallback(async () => {
    await Promise.resolve();
    setCargando(true);
    setError(null);

    try {
      const [
        productosApi,
        variantesApi,
        materialesApi,
        serviciosApi,
        categoriasApi,
        subcategoriasApi,
        unidadesApi,
        tallasApi,
      ] = await Promise.all([
        cargarTodasLasPaginas(listarProductos),
        cargarTodasLasPaginas(listarVariantes),
        cargarTodasLasPaginas(listarMateriales),
        cargarTodasLasPaginas(listarServicios),
        cargarTodasLasPaginas(listarCategorias),
        cargarTodasLasPaginas(listarSubcategorias),
        cargarTodasLasPaginas(listarUnidadesMedida),
        cargarTodasLasPaginas(listarTallas),
      ]);

      const variantesPorProducto = new Map();
      variantesApi.forEach((variante) => {
        const idProducto = idRelacion(variante.producto, variante.producto_id);
        if (idProducto == null) return;

        const clave = String(idProducto);
        if (!variantesPorProducto.has(clave)) {
          variantesPorProducto.set(clave, []);
        }
        variantesPorProducto.get(clave).push(normalizarVariante(variante));
      });

      setProductos(
        productosApi.map((producto) =>
          normalizarProducto(
            producto,
            variantesPorProducto.get(String(producto.id)) ?? []
          )
        )
      );
      setMateriales(materialesApi.map(normalizarMaterial));
      setServicios(serviciosApi.map(normalizarServicio));
      setCategorias(categoriasApi);
      setSubcategorias(subcategoriasApi);
      setUnidades(unidadesApi);
      setTallas(tallasApi);
    } catch (err) {
      const mensaje =
        err?.detalle || err?.message || "No se pudo cargar el catálogo.";
      setError(mensaje);
      mostrarAviso(mensaje, { tono: "peligro" });
    } finally {
      setCargando(false);
    }
  }, [mostrarAviso]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- carga inicial desde la API
    cargar();
  }, [cargar]);

  /* ── Filtros en memoria ─────────────────────────────────────── */

  const itemsProductos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return productos.filter((producto) => {
      if (categoria && producto.categoria !== categoria) return false;
      if (
        color &&
        !producto.variantes.some((variante) => variante.color === color)
      ) {
        return false;
      }
      if (q && !textoProducto(producto).includes(q)) return false;
      return true;
    });
  }, [productos, busqueda, categoria, color]);

  const itemsMateriales = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return materiales.filter((material) => {
      if (categoria && material.categoria !== categoria) return false;
      if (q && !textoMaterial(material).includes(q)) return false;
      return true;
    });
  }, [materiales, busqueda, categoria]);

  const itemsServicios = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return servicios.filter(
      (servicio) =>
        !q || textoSimple(servicio, ["nombre", "descripcion"]).includes(q)
    );
  }, [servicios, busqueda]);

  const itemsCategorias = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return categorias.filter(
      (item) => !q || textoSimple(item, ["nombre", "tipo"]).includes(q)
    );
  }, [categorias, busqueda]);

  const itemsSubcategorias = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return subcategorias.filter(
      (item) =>
        !q ||
        textoSimple(item, ["nombre", "categoria_nombre"]).includes(q)
    );
  }, [subcategorias, busqueda]);

  const itemsUnidades = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return unidades.filter(
      (item) => !q || textoSimple(item, ["codigo", "nombre"]).includes(q)
    );
  }, [unidades, busqueda]);

  const itemsTallas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return tallas.filter(
      (item) => !q || textoSimple(item, ["codigo", "nombre"]).includes(q)
    );
  }, [tallas, busqueda]);

  const opcionesCategoria = useMemo(() => {
    const base =
      pestana === "PRODUCTO"
        ? productos.map((producto) => producto.categoria)
        : pestana === "MATERIAL"
          ? materiales.map((material) => material.categoria)
          : [];

    return [...new Set(base.filter((nombre) => nombre && nombre !== "—"))].sort(
      (a, b) => a.localeCompare(b, "es")
    );
  }, [pestana, productos, materiales]);

  const colores = useMemo(() => {
    if (pestana !== "PRODUCTO") return [];
    return [
      ...new Set(
        productos.flatMap((producto) =>
          producto.variantes.map((variante) => variante.color)
        )
      ),
    ]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, "es"));
  }, [pestana, productos]);

  const opcionesUnidad = useMemo(
    () =>
      unidades.map((unidad) => ({
        valor: unidad.id,
        etiqueta: etiquetaUnidad(unidad),
      })),
    [unidades]
  );

  const opcionesTalla = useMemo(
    () =>
      tallas.map((talla) => ({
        valor: talla.id,
        etiqueta: `${talla.codigo} - ${talla.nombre}`,
      })),
    [tallas]
  );

  const opcionesProducto = useMemo(
    () =>
      productos.map((producto) => ({
        valor: producto.id,
        etiqueta: `${producto.codigo} - ${producto.nombre}`,
      })),
    [productos]
  );

  const opcionesCategoriaMaterial = useMemo(
    () =>
      categorias
        .filter((item) => item.tipo === "MATERIAL")
        .map((item) => ({ valor: item.id, etiqueta: item.nombre })),
    [categorias]
  );

  const opcionesSubcategoria = useMemo(
    () =>
      subcategorias.map((item) => ({
        valor: item.id,
        etiqueta: `${item.categoria_nombre ?? "Sin categoría"} · ${item.nombre}`,
      })),
    [subcategorias]
  );

  const opcionesCategoriaPadre = useMemo(
    () =>
      categorias.map((item) => ({
        valor: item.id,
        etiqueta: `${item.nombre} (${item.tipo})`,
      })),
    [categorias]
  );

  /* ── Navegación y filtros ────────────────────────────────────── */

  function cambiarPestana(nueva) {
    if (nueva === pestana) return;
    setPestana(nueva);
    setPagina(1);
    setBusqueda("");
    setCategoria("");
    setColor("");
  }

  function cambiarFiltro(setter) {
    return (valor) => {
      setter(valor);
      setPagina(1);
    };
  }

  /* ── Acciones de escritura ───────────────────────────────────── */

  const abrirCrear = useCallback((entidad, extra = {}) => {
    setAccion({ modo: "crear", entidad, item: null, ...extra });
  }, []);

  const abrirEditar = useCallback((entidad, item) => {
    setAccion({ modo: "editar", entidad, item });
  }, []);

  const abrirEliminar = useCallback((entidad, item) => {
    setAccion({ modo: "eliminar", entidad, item });
  }, []);

  const cerrarAccion = useCallback(() => setAccion(null), []);

  /** Guarda (crea o actualiza) la entidad de la acción actual. */
  const guardar = useCallback(
    async (entidad, datos) => {
      const item = accion?.item;

      try {
        if (item?.id) {
          await actualizarRecurso(entidad, item.id, datos);
        } else {
          await crearRecurso(entidad, datos);
        }

        mostrarAviso(
          item?.id ? "Registro actualizado." : "Registro creado.",
          { tono: "exito" }
        );
        cerrarAccion();
        await cargar();
        return { ok: true };
      } catch (err) {
        const normalizado = manejarErrorHttp(err);
        return {
          ok: false,
          mensaje: normalizado.detalle || normalizado.message,
        };
      }
    },
    [accion, mostrarAviso, cerrarAccion, cargar]
  );

  /** Confirma la baja lógica de la entidad de la acción actual. */
  const confirmarEliminar = useCallback(async () => {
    const { entidad, item } = accion ?? {};
    if (!item?.id) return { ok: false, mensaje: "Registro no válido." };

    try {
      await eliminarRecurso(entidad, item.id);
      mostrarAviso("Registro eliminado.", { tono: "exito" });
      cerrarAccion();
      await cargar();
      return { ok: true };
    } catch (err) {
      const normalizado = manejarErrorHttp(err);
      return {
        ok: false,
        mensaje: normalizado.detalle || normalizado.message,
      };
    }
  }, [accion, mostrarAviso, cerrarAccion, cargar]);

  return {
    /* datos */
    cargando,
    error,
    recargar: cargar,
    cantidadProductos: productos.length,
    cantidadMateriales: materiales.length,
    cantidadServicios: servicios.length,
    cantidadCategorias: categorias.length,
    cantidadSubcategorias: subcategorias.length,
    cantidadUnidades: unidades.length,
    cantidadTallas: tallas.length,
    itemsProductos,
    itemsMateriales,
    itemsServicios,
    itemsCategorias,
    itemsSubcategorias,
    itemsUnidades,
    itemsTallas,
    /* pestaña */
    pestana,
    cambiarPestana,
    /* filtros */
    busqueda,
    setBusqueda: cambiarFiltro(setBusqueda),
    categoria,
    setCategoria: cambiarFiltro(setCategoria),
    color,
    setColor: cambiarFiltro(setColor),
    opcionesCategoria,
    colores,
    /* opciones de formularios */
    opcionesUnidad,
    opcionesTalla,
    opcionesProducto,
    opcionesCategoriaMaterial,
    opcionesSubcategoria,
    opcionesCategoriaPadre,
    /* paginación */
    pagina,
    setPagina,
    porPagina: POR_PAGINA_CATALOGO,
    /* acciones */
    accion,
    abrirCrear,
    abrirEditar,
    abrirEliminar,
    cerrarAccion,
    guardar,
    confirmarEliminar,
  };
}
