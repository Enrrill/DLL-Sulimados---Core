import { useId } from "react";

/**
 * Área de texto del sistema, con etiqueta y mensaje de error accesible.
 * Misma estética que `TextField`; se usa en descripciones del catálogo.
 */
export function TextAreaField({
  label,
  error,
  className = "",
  rows = 3,
  ref,
  ...textareaProps
}) {
  const id = useId();
  const idError = `${id}-error`;

  return (
    <div className={`flex w-full flex-col gap-2 ${className}`}>
      <label
        htmlFor={id}
        className="text-xs leading-4 font-medium tracking-[0.1px]"
      >
        {label}
      </label>

      <textarea
        ref={ref}
        id={id}
        rows={rows}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? idError : undefined}
        className={`w-full resize-y rounded-campo border bg-superficie px-3 py-2 text-sm text-texto outline-none transition-[border-color,box-shadow] duration-120 placeholder:text-borde-fuerte ${
          error
            ? "border-peligro ring-1 ring-peligro"
            : "border-borde-fuerte focus:border-marca-foco focus:ring-1 focus:ring-marca-foco"
        }`}
        {...textareaProps}
      />

      {error && (
        <p id={idError} className="text-xs leading-4 text-peligro">
          {error}
        </p>
      )}
    </div>
  );
}
