/**
 * useInventario.js — Catálogo de inventario en modo solo lectura.
 *
 * La pestaña *Productos* combina `GET /catalog/productos/` con
 * `GET /catalog/variantes/` para mostrar el desglose por `VarianteProducto`
 * (`sku`, `talla`, `color`, `codigo_barras`). El producto padre NO tiene
 * `precio`, `valor_stock` ni `unidad_medida`.
 *
 * La pestaña *Materia prima* consume `GET /catalog/materiales/`
 * (`codigo`, `nombre`, `categoria`, `unidad_medida`, `es_continuo`,
 * `stock_minimo_global`). `Material` no tiene `color`.
 *
 * `/api/v1/catalog/` es 100% lectura: este hook no expone ninguna acción de
 * escritura ni llama a `inventarioLegacyService`.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAviso } from "../../../hooks/useAviso";
import {
  listarMateriales,
  listarProductos,
  listarVariantes,
} from "../../catalogo/api/catalogoService";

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

/** Nombre de categoría de un producto (`subcategoria.categoria` o `categoria`). */
function categoriaDeProducto(producto) {
  const subcategoria = producto?.subcategoria;

  if (subcategoria && typeof subcategoria === "object") {
    const categoria = subcategoria.categoria;
    if (categoria && typeof categoria === "object") {
      return categoria.nombre ?? "—";
    }
    if (typeof categoria === "string" && categoria) return categoria;
    return subcategoria.nombre ?? "—";
  }

  if (typeof subcategoria === "string" && subcategoria) return subcategoria;

  const categoria = producto?.categoria;
  if (categoria && typeof categoria === "object") return categoria.nombre ?? "—";
  if (typeof categoria === "string" && categoria) return categoria;

  return "—";
}

/** Nombre de categoría de un material (objeto o texto plano). */
function categoriaDeMaterial(material) {
  const categoria = material?.categoria;
  if (categoria && typeof categoria === "object") return categoria.nombre ?? "—";
  if (typeof categoria === "string" && categoria) return categoria;
  return "—";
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

/** Id del producto al que pertenece una variante. */
function idProductoDeVariante(variante) {
  const producto = variante?.producto;
  if (producto && typeof producto === "object") return producto.id;
  return producto ?? variante?.producto_id ?? null;
}

/** Normaliza una variante para la tabla de productos. */
function normalizarVariante(variante) {
  return {
    id: variante.id,
    sku: variante.sku ?? "—",
    talla: etiquetaTalla(variante.talla),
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
    categoria: categoriaDeMaterial(material),
    unidad_medida: etiquetaUnidad(material.unidad_medida),
    es_continuo: Boolean(material.es_continuo),
    stock_minimo_global:
      material.stock_minimo_global === null ||
      material.stock_minimo_global === undefined
        ? ""
        : String(material.stock_minimo_global),
  };
}

/** Texto plano para la búsqueda de productos (incluye variantes). */
function textoProducto(producto) {
  return [
    producto.codigo,
    producto.nombre,
    producto.descripcion,
    producto.categoria,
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

export function useInventario() {
  const mostrarAviso = useAviso((s) => s.mostrar);

  const [productos, setProductos] = useState([]);
  const [materiales, setMateriales] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const [pestana, setPestana] = useState("PRODUCTO"); // "PRODUCTO" | "MATERIAL"
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("");
  const [color, setColor] = useState("");
  const [pagina, setPagina] = useState(1);

  const cargar = useCallback(async () => {
    await Promise.resolve();
    setCargando(true);
    setError(null);

    try {
      const [productosApi, variantesApi, materialesApi] = await Promise.all([
        cargarTodasLasPaginas(listarProductos),
        cargarTodasLasPaginas(listarVariantes),
        cargarTodasLasPaginas(listarMateriales),
      ]);

      const variantesPorProducto = new Map();
      variantesApi.forEach((variante) => {
        const idProducto = idProductoDeVariante(variante);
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
    } catch (err) {
      const mensaje = err?.detalle || err?.message || "No se pudo cargar el catálogo.";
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

  const categorias = useMemo(() => {
    const base = pestana === "PRODUCTO" ? productos : materiales;
    return [...new Set(base.map((item) => item.categoria).filter(Boolean))].sort(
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

  return {
    /* datos */
    cargando,
    error,
    recargar: cargar,
    cantidadProductos: productos.length,
    cantidadMateriales: materiales.length,
    itemsProductos,
    itemsMateriales,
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
    categorias,
    colores,
    /* paginación */
    pagina,
    setPagina,
    porPagina: POR_PAGINA_CATALOGO,
  };
}
