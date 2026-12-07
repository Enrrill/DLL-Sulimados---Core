/**
 * ContenedorTabla.jsx — Estados comunes de los listados de control:
 * cargando, error con reintento, vacío y contenido.
 */

function Tarjeta({ children }) {
  return (
    <div className="rounded-tarjeta border border-borde bg-superficie shadow-tarjeta">
      {children}
    </div>
  );
}

export function ContenedorTabla({
  cargando = false,
  error = null,
  vacio = false,
  mensajeCargando = "Cargando…",
  mensajeVacio = "No se encontraron registros con los filtros aplicados.",
  onReintentar,
  children,
}) {
  if (cargando) {
    return (
      <Tarjeta>
        <p className="px-6 py-12 text-center text-texto-secundario">
          {mensajeCargando}
        </p>
      </Tarjeta>
    );
  }

  if (error) {
    return (
      <Tarjeta>
        <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
          <p className="text-peligro">{error}</p>
          {onReintentar && (
            <button
              type="button"
              onClick={onReintentar}
              className="h-9 cursor-pointer rounded-campo border border-borde-fuerte bg-superficie px-4 text-sm font-medium hover:bg-fondo focus-visible:outline-marca"
            >
              Reintentar
            </button>
          )}
        </div>
      </Tarjeta>
    );
  }

  if (vacio) {
    return (
      <Tarjeta>
        <p className="px-6 py-12 text-center text-texto-secundario">
          {mensajeVacio}
        </p>
      </Tarjeta>
    );
  }

  return children;
}
