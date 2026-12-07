/**
 * NavegacionAuditoria.jsx — Subnavegación del módulo de Auditoría.
 *
 * Por ahora solo expone *Movimientos* (libro operativo de stock, leído desde
 * `/inventory/movimientos/`). Las bitácoras append-only (`BitacoraAccion` /
 * `BitacoraStock`) se agregarán como pestañas en la Fase 4.
 */

import { NavLink } from "react-router-dom";
import { usePermisos } from "../../../hooks/usePermisos";

const ITEMS = [
  {
    id: "movimientos",
    texto: "Movimientos",
    ruta: "/auditoria/movimientos",
    accion: "VER_MOVIMIENTOS",
  },
];

const claseBase =
  "inline-flex items-center gap-1.5 border-b-2 px-1 pb-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-120 focus-visible:outline-marca";

export function NavegacionAuditoria() {
  const { puede, ACCIONES } = usePermisos();

  const visibles = ITEMS.filter(
    (item) => !item.accion || puede(ACCIONES[item.accion])
  );

  return (
    <nav
      aria-label="Subvistas de Auditoría"
      className="mb-5 flex flex-wrap gap-x-5 gap-y-1 border-b border-borde"
    >
      {visibles.map((item) => (
        <NavLink
          key={item.id}
          to={item.ruta}
          end
          className={({ isActive }) =>
            `${claseBase} ${
              isActive
                ? "border-marca text-marca"
                : "border-transparent text-texto-secundario hover:border-borde-fuerte hover:text-texto"
            }`
          }
        >
          {item.texto}
        </NavLink>
      ))}
    </nav>
  );
}
