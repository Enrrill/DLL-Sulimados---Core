/**
 * PaginacionSimple.jsx — Controles ← / → reutilizables.
 *
 * Se usa tanto en los listados del catálogo (paginación en memoria) como en
 * la pantalla de lotes (paginación del backend con 20 elementos por página).
 */

export function PaginacionSimple({
  pagina = 1,
  totalPaginas = 1,
  setPagina,
  total,
  etiquetaTotal,
}) {
  const paginas = Math.max(1, Number(totalPaginas) || 1);
  const actual = Math.min(Math.max(1, Number(pagina) || 1), paginas);

  return (
    <nav
      aria-label="Paginación"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-borde px-5 py-3"
    >
      <p className="text-sm text-texto-secundario">
        {etiquetaTotal ??
          (typeof total === "number" ? `${total} registro(s)` : "")}
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPagina((p) => Math.max(1, p - 1))}
          disabled={actual === 1}
          aria-label="Página anterior"
          className="grid size-8 place-items-center rounded-campo border border-borde text-texto-secundario transition-colors duration-120 hover:enabled:bg-fondo disabled:cursor-default disabled:opacity-40"
        >
          <svg
            viewBox="0 0 24 24"
            width={14}
            height={14}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <span className="min-w-[52px] text-center text-sm tabular-nums text-texto-secundario">
          {actual}/{paginas}
        </span>

        <button
          type="button"
          onClick={() => setPagina((p) => Math.min(paginas, p + 1))}
          disabled={actual === paginas}
          aria-label="Página siguiente"
          className="grid size-8 place-items-center rounded-campo border border-borde text-texto-secundario transition-colors duration-120 hover:enabled:bg-fondo disabled:cursor-default disabled:opacity-40"
        >
          <svg
            viewBox="0 0 24 24"
            width={14}
            height={14}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>
    </nav>
  );
}
