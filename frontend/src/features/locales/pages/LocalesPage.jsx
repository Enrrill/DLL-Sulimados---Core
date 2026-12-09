import { CabeceraPagina } from "../../../app/layout/AppShell";
import { Button } from "../../../components/Button";
import { ModalConfirmacion } from "../../../components/ModalConfirmacion";
import { ModalLocal } from "../components/ModalLocal";
import { TablaLocales } from "../components/TablaLocales";
import { useLocales } from "../hooks/useLocales";

const claseSelect =
  "h-9 cursor-pointer rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto " +
  "focus:outline-none focus:border-marca-foco focus:ring-1 focus:ring-marca-foco";

export function LocalesPage() {
  const locales = useLocales();
  const accion = locales.accion;

  return (
    <>
      <CabeceraPagina titulo="Locales">
        <Button variant="secondary" inline onClick={locales.recargar} loading={locales.cargando}>
          Actualizar
        </Button>
        <Button inline onClick={locales.abrirCrear}>
          + Nuevo local
        </Button>
      </CabeceraPagina>

      <p className="mb-5 text-sm text-texto-secundario">
        Sucursales del negocio. Al desactivar un local deja de estar disponible para nuevas
        operaciones, sin borrar su historial.
      </p>

      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-tarjeta border border-borde bg-superficie px-5 py-4 shadow-tarjeta">
        <div className="flex min-w-[220px] flex-1 flex-col gap-1.5">
          <label htmlFor="buscar-local" className="text-xs font-medium leading-none text-texto-secundario">
            Buscar
          </label>
          <input
            id="buscar-local"
            type="search"
            value={locales.filtros.search}
            onChange={(e) => locales.setFiltro("search")(e.target.value)}
            placeholder="Código, nombre, dirección o contacto"
            className="h-9 w-full rounded-campo border border-borde-fuerte bg-superficie px-3 text-sm text-texto outline-none placeholder:text-borde-fuerte focus:border-marca-foco focus:ring-1 focus:ring-marca-foco"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="estado-local" className="text-xs font-medium leading-none text-texto-secundario">
            Estado
          </label>
          <select
            id="estado-local"
            value={locales.filtros.estado}
            onChange={(e) => locales.setFiltro("estado")(e.target.value)}
            className={claseSelect}
          >
            <option value="activos">Activos</option>
            <option value="inactivos">Inactivos</option>
            <option value="todos">Todos</option>
          </select>
        </div>

        <button
          type="button"
          onClick={locales.limpiarFiltros}
          className="h-9 cursor-pointer rounded-campo border border-borde-fuerte bg-superficie px-4 text-sm font-medium transition-colors duration-120 hover:bg-fondo focus-visible:outline-marca"
        >
          Limpiar
        </button>
      </div>

      <TablaLocales
        locales={locales.locales}
        cargando={locales.cargando}
        error={locales.error}
        onReintentar={locales.recargar}
        onEditar={locales.abrirEditar}
        onDesactivar={locales.abrirDesactivar}
        onReactivar={locales.reactivar}
      />

      {(accion?.tipo === "crear" || accion?.tipo === "editar") && (
        <ModalLocal
          key={`${accion.tipo}-${accion.local?.id ?? "nuevo"}`}
          local={accion.tipo === "editar" ? accion.local : null}
          onGuardar={locales.guardar}
          onCerrar={locales.cerrarAccion}
        />
      )}

      {accion?.tipo === "desactivar" && (
        <ModalConfirmacion
          titulo="Desactivar local"
          mensaje="El local dejará de estar disponible para nuevas operaciones. Su historial se conserva."
          detalle={`${accion.local?.codigo ?? ""} - ${accion.local?.nombre ?? ""}`}
          textoConfirmar="Desactivar"
          onConfirmar={locales.confirmarDesactivar}
          onCerrar={locales.cerrarAccion}
        />
      )}
    </>
  );
}
