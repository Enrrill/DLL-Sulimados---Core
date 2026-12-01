/**
 * useInventario.js — Estado local del módulo de Inventario.
 *
 * Centraliza toda la lógica de:
 *   - Pestaña activa (productos / materiales).
 *   - Filtros: búsqueda, categoría, color, soloSinStock.
 *   - Paginación.
 *   - Modal activo: "nuevo" | "editar" | "ajuste" | "confirmarEliminar" | null.
 *   - Ítem seleccionado para editar o eliminar.
 *   - CRUD y ajuste de stock delegados a `api/inventarioService.js`.
 *   - Notificaciones toast de éxito/error al crear, editar, ajustar o eliminar.
 *
 * El servicio conserva los datos de prueba en memoria hasta que el backend
 * publique los endpoints; este hook no cambia al conectar la API.
 */

import { useEffect, useMemo, useState } from "react";
import { useAviso } from "../../../hooks/useAviso";
import { cantidad as formatoCantidad } from "../../../utils/formato";
import * as inventarioService from "../api/inventarioService";
import { categoriasUnicas, coloresUnicos } from "../api/mockData";

const POR_PAGINA = 10;

export function useInventario() {
  /* ── Notificaciones visuales (toast global) ── */
  const mostrarAviso = useAviso((s) => s.mostrar);

  /* ── Datos base: hidratación inmediata solo en mock; en modo real carga por API ── */
  const [datosIniciales] = useState(inventarioService.obtenerItemsIniciales);
  const [productos, setProductos] = useState(datosIniciales.productos);
  const [materiales, setMateriales] = useState(datosIniciales.materiales);
  const [cargando, setCargando] = useState(!inventarioService.esModoMock());

  useEffect(() => {
    if (inventarioService.esModoMock()) return undefined;

    let cancelado = false;

    inventarioService
      .listarItems()
      .then((items) => {
        if (cancelado) return;
        setProductos(items.filter((item) => item.tipo !== "MATERIAL"));
        setMateriales(items.filter((item) => item.tipo === "MATERIAL"));
      })
      .catch((error) => {
        if (cancelado) return;
        mostrarAviso(error?.message ?? "No se pudo cargar el inventario.", {
          tono: "peligro",
        });
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [mostrarAviso]);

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

  /** Setter de la lista que corresponde al tipo del ítem. */
  function setterDe(tipo) {
    return tipo === "MATERIAL" ? setMateriales : setProductos;
  }

  /**
   * Crea un nuevo ítem en la pestaña que corresponda a su tipo.
   * @param {object} datos — campos del formulario sin `id`.
   */
  async function crearItem(datos) {
    try {
      const nuevo = await inventarioService.crearItem(datos);
      setterDe(nuevo.tipo)((prev) => [...prev, nuevo]);

      /* Lleva al usuario a la pestaña del ítem creado, limpia los filtros y
         salta a la última página para que el nuevo registro quede visible. */
      const totalDestino =
        (nuevo.tipo === "MATERIAL" ? materiales.length : productos.length) + 1;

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
    } catch (error) {
      mostrarAviso(
        error?.message ?? "No se pudo agregar el ítem al inventario.",
        { tono: "peligro" }
      );
    }
  }

  /**
   * Actualiza el ítem seleccionado conservando su id y tipo.
   * @param {object} datos — campos del formulario (sin `id`).
   */
  async function editarItem(datos) {
    if (!itemSeleccionado) return;

    try {
      const actualizado = await inventarioService.actualizarItem(
        itemSeleccionado.id,
        datos
      );

      setterDe(actualizado.tipo)((prev) =>
        prev.map((item) =>
          Number(item.id) === Number(actualizado.id) ? actualizado : item
        )
      );

      mostrarAviso(`"${actualizado.descripcion}" se actualizó correctamente.`, {
        tono: "exito",
      });
      cerrarModal();
    } catch (error) {
      mostrarAviso(error?.message ?? "No se pudo actualizar el ítem.", {
        tono: "peligro",
      });
    }
  }

  /**
   * Elimina un ítem por su id (después de la confirmación del usuario).
   * @param {number} id
   */
  async function eliminarItem(id) {
    const objetivo =
      itemSeleccionado ??
      todosLosItems.find((item) => Number(item.id) === Number(id));

    try {
      const eliminado = await inventarioService.eliminarItem(id);
      const tipoObjetivo = eliminado?.tipo ?? objetivo?.tipo ?? pestana;
      const descripcionObjetivo =
        eliminado?.descripcion ?? objetivo?.descripcion ?? "El ítem";

      setterDe(tipoObjetivo)((prev) =>
        prev.filter((item) => Number(item.id) !== Number(id))
      );

      mostrarAviso(`"${descripcionObjetivo}" se eliminó del inventario.`, {
        tono: "exito",
      });
      cerrarModal();
    } catch (error) {
      mostrarAviso(error?.message ?? "No se pudo eliminar el ítem.", {
        tono: "peligro",
      });
    }
  }

  /**
   * Ajusta el stock de un ítem (suma o resta).
   * @param {number} id
   * @param {number} delta  — positivo = entrada, negativo = salida
   * @param {string} motivo — motivo del movimiento
   */
  async function ajustarStock(id, delta, motivo) {
    try {
      const actualizado = await inventarioService.ajustarStock(
        id,
        delta,
        motivo
      );

      setterDe(actualizado.tipo)((prev) =>
        prev.map((item) =>
          Number(item.id) === Number(actualizado.id) ? actualizado : item
        )
      );

      mostrarAviso(
        `${delta > 0 ? "Entrada" : "Salida"} de ${formatoCantidad(
          Math.abs(delta)
        )} ${actualizado.unidad_medida} · ${motivo} · "${actualizado.descripcion}".`,
        { tono: "exito", duracion: 3400 }
      );
      cerrarModal();
    } catch (error) {
      mostrarAviso(error?.message ?? "No se pudo ajustar el stock.", {
        tono: "peligro",
      });
    }
  }

  return {
    /* datos */
    cargando,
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
