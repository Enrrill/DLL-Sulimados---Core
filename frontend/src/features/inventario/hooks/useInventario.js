/**
 * useInventario.js — Estado local del módulo de Inventario.
 *
 * Centraliza toda la lógica de:
 *   - Pestaña activa (productos / materiales).
 *   - Filtros: búsqueda, categoría, color, soloSinStock.
 *   - Paginación.
 *   - Modal activo: "nuevo" | "editar" | "ajuste" | "confirmarEliminar" | null.
 *   - Ítem seleccionado para editar o eliminar.
 *   - CRUD sobre el array de datos (simulado con mock; en Paso 4 se conecta a la API).
 *
 * En el Paso 4 las funciones crearItem / editarItem / eliminarItem / ajustarStock
 * se reemplazarán por mutations de TanStack Query que llaman a inventarioApi.js.
 */

import { useMemo, useState } from "react";
import {
  categoriasUnicas,
  coloresUnicos,
  MATERIALES_MOCK,
  PRODUCTOS_MOCK,
} from "../api/mockData";

const POR_PAGINA = 10;

export function useInventario() {
  /* ── Datos base (se reemplaza por useQuery en Paso 4) ── */
  const [productos, setProductos]  = useState(PRODUCTOS_MOCK);
  const [materiales, setMateriales] = useState(MATERIALES_MOCK);

  /* ── Pestaña activa ── */
  const [pestana, setPestana] = useState("PRODUCTO"); // "PRODUCTO" | "MATERIAL"

  /* ── Filtros ── */
  const [busqueda,     setBusqueda]     = useState("");
  const [categoria,    setCategoria]    = useState("");
  const [color,        setColor]        = useState("");
  const [soloSinStock, setSoloSinStock] = useState(false);

  /* ── Paginación ── */
  const [pagina, setPagina] = useState(1);

  /* ── Modales ── */
  const [modal,          setModal]          = useState(null); // "nuevo" | "editar" | "ajuste" | "confirmarEliminar"
  const [itemSeleccionado, setItemSeleccionado] = useState(null);

  /* ── Datos de la pestaña activa ── */
  const itemsBase = pestana === "PRODUCTO" ? productos : materiales;

  /* ── Lista de categorías y colores para los filtros ── */
  const categorias = useMemo(() => categoriasUnicas(itemsBase), [itemsBase]);
  const colores     = useMemo(() => coloresUnicos(itemsBase),    [itemsBase]);

  /* ── Filtrado reactivo ── */
  const itemsFiltrados = useMemo(() => {
    const q = busqueda.toLowerCase().trim();
    return itemsBase.filter((item) => {
      if (q && !item.descripcion.toLowerCase().includes(q))   return false;
      if (categoria && item.categoria !== categoria)           return false;
      if (color && item.color !== color)                       return false;
      if (soloSinStock && Number(item.cantidad) !== 0)         return false;
      return true;
    });
  }, [itemsBase, busqueda, categoria, color, soloSinStock]);

  /* ── Resetear página cuando cambia algún filtro o pestaña ── */
  function cambiarPestana(nueva) {
    setPestana(nueva);
    setPagina(1);
    setBusqueda("");
    setCategoria("");
    setColor("");
    setSoloSinStock(false);
  }

  function cambiarFiltro(setter) {
    return (valor) => {
      setter(valor);
      setPagina(1);
    };
  }

  /* ── Acciones de modales ── */
  function abrirNuevo() {
    setItemSeleccionado(null);
    setModal("nuevo");
  }

  function abrirEditar(item) {
    setItemSeleccionado(item);
    setModal("editar");
  }

  function abrirAjuste() {
    setItemSeleccionado(null);
    setModal("ajuste");
  }

  function abrirConfirmarEliminar(item) {
    setItemSeleccionado(item);
    setModal("confirmarEliminar");
  }

  function cerrarModal() {
    setModal(null);
    setItemSeleccionado(null);
  }

  /* ── CRUD simulado (se reemplaza en Paso 4 por mutaciones de la API) ── */
  const setterActivo = pestana === "PRODUCTO" ? setProductos : setMateriales;

  /**
   * Crea un nuevo ítem y lo agrega al listado activo.
   * @param {object} datos — campos del formulario sin `id`.
   */
  function crearItem(datos) {
    const nuevo = {
      ...datos,
      id: Date.now(), // id temporal hasta conectar la API
      tipo: pestana,
      activo: true,
    };
    setterActivo((prev) => [...prev, nuevo]);
  }

  /**
   * Actualiza un ítem existente por su id.
   * @param {object} datos — incluye el `id` del ítem.
   */
  function editarItem(datos) {
    setterActivo((prev) =>
      prev.map((item) => (item.id === datos.id ? { ...item, ...datos } : item))
    );
  }

  /**
   * Elimina un ítem por su id.
   * @param {number} id
   */
  function eliminarItem(id) {
    setterActivo((prev) => prev.filter((item) => item.id !== id));
  }

  /**
   * Ajusta el stock de un ítem (suma o resta).
   * @param {number} id
   * @param {number} delta — positivo = entrada, negativo = salida
   */
  function ajustarStock(id, delta) {
    setterActivo((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, cantidad: Math.max(0, Number(item.cantidad) + delta) }
          : item
      )
    );
  }

  return {
    /* datos */
    itemsFiltrados,
    cantidadProductos: productos.length,
    cantidadMateriales: materiales.length,
    /* pestaña */
    pestana,
    cambiarPestana,
    /* filtros */
    busqueda,     setBusqueda:     cambiarFiltro(setBusqueda),
    categoria,    setCategoria:    cambiarFiltro(setCategoria),
    color,        setColor:        cambiarFiltro(setColor),
    soloSinStock, setSoloSinStock: cambiarFiltro(setSoloSinStock),
    categorias,
    colores,
    /* paginación */
    pagina,
    setPagina,
    porPagina: POR_PAGINA,
    /* modales */
    modal,
    itemSeleccionado,
    abrirNuevo,
    abrirEditar,
    abrirAjuste,
    abrirConfirmarEliminar,
    cerrarModal,
    /* CRUD */
    crearItem,
    editarItem,
    eliminarItem,
    ajustarStock,
  };
}
