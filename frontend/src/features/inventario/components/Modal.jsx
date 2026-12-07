/**
 * Modal.jsx — Contenedor reutilizable de diálogos del módulo de Inventario.
 *
 * Responsabilidades:
 *   - Fondo oscurecido con cierre al hacer clic fuera del panel.
 *   - Cierre con la tecla Escape.
 *   - Bloqueo del scroll del documento mientras está abierto.
 *   - Cabecera con título, descripción opcional y botón de cierre.
 *   - Pie opcional para las acciones (Cancelar / Guardar).
 *
 * Props:
 *   titulo      : string | node — título del diálogo
 *   descripcion : string       — texto secundario bajo el título
 *   onCerrar    : fn           — cierre del diálogo
 *   children    : node         — contenido del cuerpo
 *   pie         : node         — acciones del pie (opcional)
 *   ancho       : "sm" | "md" | "lg"
 */

import { useEffect, useId, useRef } from "react";
import { Icono } from "../../../components/Icono";

const ANCHOS = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
};

export function Modal({
  titulo,
  descripcion,
  onCerrar,
  children,
  pie,
  ancho = "md",
  etiquetaCerrar = "Cerrar",
}) {
  const idTitulo = useId();
  const panelRef = useRef(null);
  const cerrarRef = useRef(onCerrar);

  /* Mantiene la referencia actualizada sin re-ejecutar el efecto de montaje. */
  useEffect(() => {
    cerrarRef.current = onCerrar;
  }, [onCerrar]);

  useEffect(() => {
    function alPresionarTecla(evento) {
      if (evento.key === "Escape") cerrarRef.current();
    }

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", alPresionarTecla);

    /* Solo enfoca el panel si ningún campo pidió autoFocus. */
    if (document.activeElement === document.body) {
      panelRef.current?.focus();
    }

    return () => {
      document.body.style.overflow = overflowAnterior;
      document.removeEventListener("keydown", alPresionarTecla);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-texto/40 p-4 backdrop-blur-[1px] sm:items-center"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget) onCerrar();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        className={`max-h-[calc(100vh-2rem)] w-full overflow-y-auto rounded-tarjeta border border-borde bg-superficie shadow-tarjeta outline-none ${
          ANCHOS[ancho] ?? ANCHOS.md
        }`}
      >
        {/* ── Cabecera ─────────────────────────────────────────────── */}
        <header className="flex items-start justify-between gap-4 border-b border-borde px-6 py-4">
          <div className="min-w-0">
            <h2
              id={idTitulo}
              className="text-base leading-6 font-semibold text-texto"
            >
              {titulo}
            </h2>
            {descripcion && (
              <p className="mt-0.5 text-xs leading-4 text-texto-secundario">
                {descripcion}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onCerrar}
            aria-label={etiquetaCerrar}
            title={etiquetaCerrar}
            className="grid size-8 shrink-0 place-items-center rounded-campo text-icono transition-colors duration-120 hover:bg-fondo hover:text-texto focus-visible:outline-marca"
          >
            <Icono nombre="cerrar" tamano={16} />
          </button>
        </header>

        {/* ── Cuerpo ───────────────────────────────────────────────── */}
        <div className="px-6 py-5">{children}</div>

        {/* ── Pie de acciones ──────────────────────────────────────── */}
        {pie && (
          <footer className="flex flex-wrap justify-end gap-3 border-t border-borde px-6 py-4">
            {pie}
          </footer>
        )}
      </div>
    </div>
  );
}
