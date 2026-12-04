/**
 * NavegacionInventario.jsx — Subnavegación del módulo de Inventario.
 *
 * Enlaza las subvistas disponibles y mantiene el aviso «Pronto» para
 * Transferencias (Paso 5). Se filtra con la matriz RBAC (`usePermisos`): el
 * vendedor no ve Movimientos ni Consolidado/Valorización.
 */

import { NavLink } from "react-router-dom";
import { useAviso } from "../../../hooks/useAviso";
import { usePermisos } from "../../../hooks/usePermisos";

const EN_DESARROLLO = "Esta sección de Inventario se habilitará en un paso posterior.";

const ITEMS = [
  { id: "catalogo", texto: "Catálogo", ruta: "/inventario", disponible: true },
  { id: "lotes", texto: "Lotes", ruta: "/inventario/lotes", disponible: true },
  {
    id: "transferencias",
    texto: "Transferencias",
    ruta: "/inventario/transferencias",
    disponible: false,
  },
  {
    id: "movimientos",
    texto: "Movimientos",
    ruta: "/inventario/movimientos",
    accion: "VER_MOVIMIENTOS",
    disponible: true,
  },
  {
    id: "niveles",
    texto: "Niveles mínimos",
    ruta: "/inventario/niveles-minimos",
    accion: "VER_NIVELES_MINIMOS",
    disponible: true,
  },
  {
    id: "alertas",
    texto: "Alertas",
    ruta: "/inventario/alertas",
    accion: "VER_ALERTAS",
    disponible: true,
  },
  {
    id: "consolidado",
    texto: "Consolidado",
    ruta: "/inventario/consolidado",
    accion: "VER_CONSOLIDADO",
    disponible: true,
  },
  {
    id: "valorizacion",
    texto: "Valorización",
    ruta: "/inventario/valorizacion",
    accion: "VER_VALORIZACION",
    disponible: true,
  },
];

const claseBase =
  "inline-flex items-center gap-1.5 border-b-2 px-1 pb-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-120 focus-visible:outline-marca";

export function NavegacionInventario() {
  const mostrarAviso = useAviso((s) => s.mostrar);
  const { puede, ACCIONES } = usePermisos();

  const visibles = ITEMS.filter(
    (item) => !item.accion || puede(ACCIONES[item.accion])
  );

  return (
    <nav
      aria-label="Subvistas de Inventario"
      className="mb-5 flex flex-wrap gap-x-5 gap-y-1 border-b border-borde"
    >
      {visibles.map((item) =>
        item.disponible ? (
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
        ) : (
          <button
            key={item.id}
            type="button"
            onClick={() => mostrarAviso(EN_DESARROLLO)}
            className={`${claseBase} cursor-pointer border-transparent text-texto-secundario hover:border-borde-fuerte hover:text-texto`}
            title="Próximamente"
          >
            {item.texto}
            <span className="rounded-full bg-chip px-1.5 py-0.5 text-[10px] font-semibold text-texto-secundario">
              Pronto
            </span>
          </button>
        )
      )}
    </nav>
  );
}
