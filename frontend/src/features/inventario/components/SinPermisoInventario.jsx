/**
 * SinPermisoInventario.jsx — Bloqueo visual para subvistas restringidas.
 *
 * El backend sigue siendo la autoridad y puede responder `403`; este aviso
 * evita mostrar una tabla vacía cuando un rol entra por URL directa.
 */

export function SinPermisoInventario({
  mensaje = "No tiene permisos para esta operación",
  detalle = "Esta sección está reservada a los roles admin y gerente.",
}) {
  return (
    <div className="rounded-tarjeta border border-borde bg-superficie px-6 py-12 text-center shadow-tarjeta">
      <p className="text-base font-semibold text-texto">{mensaje}</p>
      {detalle && (
        <p className="mt-1.5 text-sm text-texto-secundario">{detalle}</p>
      )}
    </div>
  );
}
