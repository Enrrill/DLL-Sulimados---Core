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
 *   - Notificaciones toast de éxito/error al crear, editar, ajustar o eliminar.
 *
 * En el Paso 4 las funciones crearItem / editarItem / eliminarItem / ajustarStock
 * se reemplazarán por mutations de TanStack Query que llaman a inventarioApi.js.
 */

import { useMemo, useState } from "react";
import { useAviso } from "../../../hooks/useAviso";
import { cantidad as formatoCantidad } from "../../../utils/formato";
import {
  categoriasUnicas,
  coloresUnicos,
  MATERIALES_MOCK,
  PRODUCTOS_MOCK,
} from "../api/mockData";
import { hexDeColor } from "../utils/catalogos";

const POR_PAGINA = 10;

export function useInventario() {
  /* ── Notificaciones visuales (toast global) ── */
  const mostrarAviso = useAviso((s) => s.mostrar);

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

  /* ── Todos los ítems (productos + materia prima) para ajustar stock ── */
  const todosLosItems = useMemo(
    () => [...productos, ...materiales],
    [productos, materiales]
  );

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
   * Crea un nuevo ítem en la pestaña que corresponda a su tipo.
   * @param {object} datos — campos del formulario sin `id`.
   */
  function crearItem(datos) {
    const nuevo = {
      ...datos,
      id: Date.now(), // id temporal hasta conectar la API
      activo: true,
      color_hex: datos.color_hex ?? hexDeColor(datos.color),
    };

    const setterDestino =
      datos.tipo === "MATERIAL" ? setMateriales : setProductos;
    setterDestino((prev) => [...prev, nuevo]);

    /* Lleva al usuario a la pestaña del ítem creado, limpia los filtros y
       salta a la última página para que el nuevo registro quede visible. */
    const totalDestino =
      (datos.tipo === "MATERIAL" ? materiales.length : productos.length) + 1;

    setPestana(nuevo.tipo);
    setBusqueda("");
    setCategoria("");
    setColor("");
    setSoloSinStock(false);
    setPagina(Math.max(1, Math.ceil(totalDestino / POR_PAGINA)));

    mostrarAviso(`"${nuevo.descripcion}" se agregó al inventario.`, {
      tono: "exito",
    });
    cerrarModal();
  }

  /**
   * Actualiza el ítem seleccionado conservando su id y tipo.
   * @param {object} datos — campos del formulario (sin `id`).
   */
  function editarItem(datos) {
    if (!itemSeleccionado) return;

    const actualizado = { ...itemSeleccionado, ...datos };

    setterActivo((prev) =>
      prev.map((item) => (item.id === actualizado.id ? actualizado : item))
    );

    mostrarAviso(`"${actualizado.descripcion}" se actualizó correctamente.`, {
      tono: "exito",
    });
    cerrarModal();
  }

  /**
   * Elimina un ítem por su id (después de la confirmación del usuario).
   * @param {number} id
   */
  function eliminarItem(id) {
    const item = itemsBase.find((registro) => registro.id === id);

    setterActivo((prev) => prev.filter((registro) => registro.id !== id));

    mostrarAviso(
      item
        ? `"${item.descripcion}" se eliminó del inventario.`
        : "El ítem se eliminó del inventario.",
      { tono: "exito" }
    );
    cerrarModal();
  }

  /**
   * Ajusta el stock de un ítem (suma o resta).
   * @param {number} id
   * @param {number} delta  — positivo = entrada, negativo = salida
   * @param {string} motivo — motivo del movimiento (opcional)
   */
  function ajustarStock(id, delta, motivo = "Ajuste manual") {
    const esMaterial = materiales.some((registro) => registro.id === id);
    const lista = esMaterial ? materiales : productos;
    const item = lista.find((registro) => registro.id === id);

    if (!item) {
      mostrarAviso("No se encontró el ítem seleccionado.", { tono: "peligro" });
      return;
    }

    const nuevoStock = Number(item.cantidad) + delta;

    if (nuevoStock < 0) {
      mostrarAviso(
        `No hay stock suficiente de "${item.descripcion}" para registrar la salida.`,
        { tono: "peligro" }
      );
      return;
    }

    const setter = esMaterial ? setMateriales : setProductos;
    setter((prev) =>
      prev.map((registro) =>
        registro.id === id ? { ...registro, cantidad: nuevoStock } : registro
      )
    );

    mostrarAviso(
      `${delta > 0 ? "Entrada" : "Salida"} de ${formatoCantidad(
        Math.abs(delta)
      )} ${item.unidad_medida} · ${motivo} · "${item.descripcion}".`,
      { tono: "exito", duracion: 3400 }
    );
    cerrarModal();
  }

  return {
    /* datos */
    itemsBase,
    todosLosItems,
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
