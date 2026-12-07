/**
 * CampoOpciones.jsx — Grupo de opciones segmentadas (tipo de ítem, entrada/salida).
 *
 * Se usa en los modales del inventario para elegir entre dos o más alternativas
 * sin depender de un <select>. La opción activa se marca con el morado de marca.
 *
 * Props:
 *   label     : string | node
 *   opciones  : { valor, etiqueta, descripcion? }[]
 *   valor     : string — valor seleccionado
 *   onChange  : fn(valor)
 *   error     : string — mensaje de validación
 *   columnas  : number — columnas del grid (default 2)
 *   className : string
 */

import { useId } from "react";

export function CampoOpciones({
  label,
  opciones,
  valor,
  onChange,
  error,
  columnas = 2,
  className = "",
}) {
  const id = useId();
  const idEtiqueta = `${id}-label`;
  const idError = `${id}-error`;

  return (
    <div className={`flex w-full flex-col gap-2 ${className}`}>
      <span
        id={idEtiqueta}
        className="text-xs leading-4 font-medium tracking-[0.1px]"
      >
        {label}
      </span>

      <div
        role="group"
        aria-labelledby={idEtiqueta}
        aria-describedby={error ? idError : undefined}
        className={`grid gap-2 ${
          columnas === 2 ? "grid-cols-2" : "grid-cols-1"
        }`}
      >
        {opciones.map((opcion) => {
          const activa = opcion.valor === valor;

          return (
            <button
              key={opcion.valor}
              type="button"
              aria-pressed={activa}
              onClick={() => onChange(opcion.valor)}
              className={`flex flex-col items-start gap-0.5 rounded-campo border px-3 py-2 text-left transition-colors duration-120 focus-visible:outline-marca ${
                activa
                  ? "border-marca bg-marca-fondo"
                  : "border-borde-fuerte bg-superficie hover:bg-fondo"
              }`}
            >
              <span
                className={`text-sm font-medium ${
                  activa ? "text-marca" : "text-texto"
                }`}
              >
                {opcion.etiqueta}
              </span>

              {opcion.descripcion && (
                <span className="text-[11px] leading-4 text-texto-secundario">
                  {opcion.descripcion}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <p id={idError} className="text-xs leading-4 text-peligro">
          {error}
        </p>
      )}
    </div>
  );
}
