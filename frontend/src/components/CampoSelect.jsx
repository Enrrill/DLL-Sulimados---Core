/**
 * CampoSelect.jsx — Select del sistema con etiqueta y error accesible.
 *
 * Sigue la estética de FiltrosInventario / TextField: etiqueta pequeña arriba,
 * control de 36px con borde y anillo de foco morado, mensaje de error debajo.
 *
 * Props:
 *   label       : string | node
 *   opciones    : string[] | { valor, etiqueta }[]
 *   placeholder : string — opción vacía inicial (ej. "Selecciona…")
 *   error       : string — mensaje de validación
 *   labelAside  : node   — contenido opcional a la derecha de la etiqueta
 *   className   : string — clases extra para el contenedor
 *
 * Compatible con register() de React Hook Form: en React 19 `ref` llega como prop.
 */

import { useId } from "react";

const claseBase =
  "h-9 w-full cursor-pointer rounded-campo border bg-superficie px-3 text-sm text-texto " +
  "transition-[border-color,box-shadow] duration-120 focus:outline-none";

export function CampoSelect({
  label,
  opciones,
  placeholder,
  error,
  labelAside,
  className = "",
  ref,
  children,
  ...selectProps
}) {
  const id = useId();
  const idError = `${id}-error`;

  return (
    <div className={`flex w-full flex-col gap-2 ${className}`}>
      <div className="flex min-h-4 items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs leading-4 font-medium tracking-[0.1px]"
        >
          {label}
        </label>
        {labelAside}
      </div>

      <select
        ref={ref}
        id={id}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? idError : undefined}
        className={`${claseBase} ${
          error
            ? "border-peligro ring-1 ring-peligro"
            : "border-borde-fuerte focus:border-marca-foco focus:ring-1 focus:ring-marca-foco"
        }`}
        {...selectProps}
      >
        {placeholder && <option value="">{placeholder}</option>}

        {opciones
          ? opciones.map((opcion) => {
              const valor =
                typeof opcion === "string" ? opcion : opcion.valor;
              const etiqueta =
                typeof opcion === "string" ? opcion : opcion.etiqueta;

              return (
                <option key={valor} value={valor}>
                  {etiqueta}
                </option>
              );
            })
          : children}
      </select>

      {error && (
        <p id={idError} className="text-xs leading-4 text-peligro">
          {error}
        </p>
      )}
    </div>
  );
}
