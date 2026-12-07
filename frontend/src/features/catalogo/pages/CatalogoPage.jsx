/**
 * CatalogoPage.jsx — Catálogo maestro con CRUD (RF-10).
 *
 * Pestañas:
 *   - Productos: productos con su desglose de variantes. Permite crear/editar
 *     productos y agregar, editar o quitar variantes.
 *   - Materia prima: materiales con categoría, unidad de medida y stock mínimo.
 *   - Servicios: servicios ofrecidos por el negocio.
 *   - Atributos: categorías, subcategorías, unidades de medida y tallas.
 *
 * La lectura está abierta a todos los roles; los botones de escritura solo se
 * muestran a `admin` y `gerente`. El backend vuelve a validar el permiso.
 */

import { useState } from "react";
import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { ModalConfirmacion } from "../../../components/ModalConfirmacion";
import { usePermisos } from "../../../hooks/usePermisos";
import { FiltrosCatalogo } from "../components/FiltrosCatalogo";
import { ModalCatalogo } from "../components/ModalCatalogo";
import { TablaCatalogoAtributos } from "../components/TablaCatalogoAtributos";
import { TablaCatalogoMateriales } from "../components/TablaCatalogoMateriales";
import { TablaCatalogoProductos } from "../components/TablaCatalogoProductos";
import { useCatalogo } from "../hooks/useCatalogo";

const PESTANAS = [
  { clave: "PRODUCTO", etiqueta: "Productos", campo: "cantidadProductos" },
  { clave: "MATERIAL", etiqueta: "Materia prima", campo: "cantidadMateriales" },
  { clave: "SERVICIO", etiqueta: "Servicios", campo: "cantidadServicios" },
  { clave: "ATRIBUTOS", etiqueta: "Atributos" },
];

const ATRIBUTOS = [
  { clave: "categoria", etiqueta: "Categorías", campo: "cantidadCategorias" },
  {
    clave: "subcategoria",
    etiqueta: "Subcategorías",
    campo: "cantidadSubcategorias",
  },
  { clave: "unidad", etiqueta: "Unidades de medida", campo: "cantidadUnidades" },
  { clave: "talla", etiqueta: "Tallas", campo: "cantidadTallas" },
];

/** Entidad que crea el botón principal según la pestaña visible. */
function entidadDePestana(pestana, atributo) {
  if (pestana === "PRODUCTO") return "producto";
  if (pestana === "MATERIAL") return "material";
  if (pestana === "SERVICIO") return "servicio";
  return atributo;
}

const ETIQUETA_NUEVO_ATRIBUTO = {
  categoria: "Nueva categoría",
  subcategoria: "Nueva subcategoría",
  unidad: "Nueva unidad de medida",
  talla: "Nueva talla",
};

function etiquetaDeNuevo(pestana, atributo) {
  if (pestana === "PRODUCTO") return "Nuevo producto";
  if (pestana === "MATERIAL") return "Nuevo material";
  if (pestana === "SERVICIO") return "Nuevo servicio";
  return ETIQUETA_NUEVO_ATRIBUTO[atributo] ?? "Nuevo registro";
}

function Pestana({ activa, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "flex items-center gap-1.5 border-b-2 pb-2.5 text-sm font-medium transition-colors duration-120 focus-visible:outline-marca " +
        (activa
          ? "border-marca text-marca"
          : "border-transparent text-texto-secundario hover:text-texto hover:border-borde-fuerte")
      }
    >
      {children}
    </button>
  );
}

export function CatalogoPage() {
  const catalogo = useCatalogo();
  const { esAdminOGerente } = usePermisos();
  const [atributo, setAtributo] = useState("categoria");

  const esAtributos = catalogo.pestana === "ATRIBUTOS";
  const entidadActiva = entidadDePestana(catalogo.pestana, atributo);

  const opciones = {
    categorias: catalogo.opcionesCategoriaPadre,
    categoriasMaterial: catalogo.opcionesCategoriaMaterial,
    subcategorias: catalogo.opcionesSubcategoria,
    unidades: catalogo.opcionesUnidad,
    tallas: catalogo.opcionesTalla,
    productos: catalogo.opcionesProducto,
  };

  const itemEnEdicion = catalogo.accion?.item;
  const etiquetaItem =
    itemEnEdicion?.nombre ??
    itemEnEdicion?.sku ??
    itemEnEdicion?.codigo ??
    "";

  function abrirNuevaVariante(producto) {
    catalogo.abrirCrear("variante", { productoId: producto.id });
  }

  function etiquetaNuevo() {
    return etiquetaDeNuevo(catalogo.pestana, atributo);
  }

  return (
    <>
      {/* ── Encabezado ─────────────────────────────────────────────── */}
      <CabeceraPagina titulo="Catálogo">
        <Button
          variant="secondary"
          inline
          onClick={catalogo.recargar}
          loading={catalogo.cargando}
        >
          Actualizar
        </Button>
        {esAdminOGerente && (
          <Button
            inline
            onClick={() => catalogo.abrirCrear(entidadActiva)}
          >
            {etiquetaNuevo()}
          </Button>
        )}
      </CabeceraPagina>

      <p className="mb-5 text-sm text-texto-secundario">
        Definiciones maestras de productos y materia prima. El stock por local
        se consulta en Inventario y el consumo de materiales en Producción.
      </p>

      {/* ── Pestañas principales ───────────────────────────────────── */}
      <div
        className="mb-5 flex flex-wrap gap-x-6 gap-y-2 border-b border-borde"
        role="tablist"
        aria-label="Tipo de ítem"
      >
        {PESTANAS.map((pestana) => (
          <Pestana
            key={pestana.clave}
            activa={catalogo.pestana === pestana.clave}
            onClick={() => catalogo.cambiarPestana(pestana.clave)}
          >
            {pestana.etiqueta}
            {pestana.campo && (
              <span className="rounded-full bg-chip px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-texto-secundario">
                {catalogo[pestana.campo]}
              </span>
            )}
          </Pestana>
        ))}
      </div>

      {/* ── Filtros (solo productos y materia prima) ───────────────── */}
      {!esAtributos && catalogo.pestana !== "SERVICIO" && (
        <div className="mb-4">
          <FiltrosCatalogo
            busqueda={catalogo.busqueda}
            setBusqueda={catalogo.setBusqueda}
            categoria={catalogo.categoria}
            setCategoria={catalogo.setCategoria}
            color={catalogo.color}
            setColor={catalogo.setColor}
            categorias={catalogo.opcionesCategoria}
            colores={catalogo.colores}
            mostrarColor={catalogo.pestana === "PRODUCTO"}
            placeholderBusqueda={
              catalogo.pestana === "PRODUCTO"
                ? "Código, nombre, SKU o código de barras"
                : "Código o nombre del material"
            }
          />
        </div>
      )}

      {/* ── Contenido ──────────────────────────────────────────────── */}
      {catalogo.pestana === "PRODUCTO" && (
        <TablaCatalogoProductos
          productos={catalogo.itemsProductos}
          pagina={catalogo.pagina}
          setPagina={catalogo.setPagina}
          porPagina={catalogo.porPagina}
          cargando={catalogo.cargando}
          error={catalogo.error}
          onReintentar={catalogo.recargar}
          puedeEscribir={esAdminOGerente}
          onEditar={catalogo.abrirEditar}
          onEliminar={catalogo.abrirEliminar}
          onNuevaVariante={abrirNuevaVariante}
          onEditarVariante={(producto, variante) =>
            catalogo.abrirEditar("variante", variante)
          }
          onEliminarVariante={(variante) =>
            catalogo.abrirEliminar("variante", variante)
          }
        />
      )}

      {catalogo.pestana === "MATERIAL" && (
        <TablaCatalogoMateriales
          materiales={catalogo.itemsMateriales}
          pagina={catalogo.pagina}
          setPagina={catalogo.setPagina}
          porPagina={catalogo.porPagina}
          cargando={catalogo.cargando}
          error={catalogo.error}
          onReintentar={catalogo.recargar}
          puedeEscribir={esAdminOGerente}
          onEditar={catalogo.abrirEditar}
          onEliminar={catalogo.abrirEliminar}
        />
      )}

      {catalogo.pestana === "SERVICIO" && (
        <TablaCatalogoAtributos
          entidad="servicio"
          filas={catalogo.itemsServicios}
          pagina={catalogo.pagina}
          setPagina={catalogo.setPagina}
          porPagina={catalogo.porPagina}
          cargando={catalogo.cargando}
          error={catalogo.error}
          onReintentar={catalogo.recargar}
          puedeEscribir={esAdminOGerente}
          onEditar={catalogo.abrirEditar}
          onEliminar={catalogo.abrirEliminar}
        />
      )}

      {esAtributos && (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            {ATRIBUTOS.map((opcion) => (
              <button
                key={opcion.clave}
                type="button"
                onClick={() => {
                  setAtributo(opcion.clave);
                  catalogo.setPagina(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-campo border px-3 py-1.5 text-sm font-medium transition-colors duration-120 ${
                  atributo === opcion.clave
                    ? "border-marca bg-marca-fondo text-marca"
                    : "border-borde-fuerte bg-superficie text-texto-secundario hover:bg-fondo"
                }`}
              >
                {opcion.etiqueta}
                <span className="rounded-full bg-chip px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                  {catalogo[opcion.campo]}
                </span>
              </button>
            ))}
          </div>

          <TablaCatalogoAtributos
            entidad={atributo}
            filas={
              atributo === "categoria"
                ? catalogo.itemsCategorias
                : atributo === "subcategoria"
                  ? catalogo.itemsSubcategorias
                  : atributo === "unidad"
                    ? catalogo.itemsUnidades
                    : catalogo.itemsTallas
            }
            pagina={catalogo.pagina}
            setPagina={catalogo.setPagina}
            porPagina={catalogo.porPagina}
            cargando={catalogo.cargando}
            error={catalogo.error}
            onReintentar={catalogo.recargar}
            puedeEscribir={esAdminOGerente}
            onEditar={catalogo.abrirEditar}
            onEliminar={catalogo.abrirEliminar}
          />
        </>
      )}

      {/* ── Modales ────────────────────────────────────────────────── */}
      {catalogo.accion && catalogo.accion.modo !== "eliminar" && (
        <ModalCatalogo
          entidad={catalogo.accion.entidad}
          item={catalogo.accion.item}
          extra={catalogo.accion}
          opciones={opciones}
          onGuardar={catalogo.guardar}
          onCerrar={catalogo.cerrarAccion}
        />
      )}

      {catalogo.accion?.modo === "eliminar" && (
        <ModalConfirmacion
          titulo="Eliminar del catálogo"
          mensaje="El registro quedará dado de baja lógica y dejará de aparecer en las listas. Esta acción no borra el historial asociado."
          detalle={etiquetaItem}
          textoConfirmar="Eliminar"
          onConfirmar={catalogo.confirmarEliminar}
          onCerrar={catalogo.cerrarAccion}
        />
      )}
    </>
  );
}
