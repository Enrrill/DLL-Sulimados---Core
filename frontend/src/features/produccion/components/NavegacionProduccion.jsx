/**
 * NavegacionProduccion.jsx — Subnavegación del módulo de Producción.
 *
 * En la Fase 1 solo está habilitado *Materia prima* (lotes, entrada, consumo y
 * desperdicio sobre `/inventory/lotes/`). Las órdenes de producción y las
 * máquinas llegan en la Fase 3 (RF-30–35) y se muestran como "Pronto".
 */

import { NavLink } from "react-router-dom";
import { useAviso } from "../../../hooks/useAviso";

const EN_DESARROLLO =
  "Esta sección de Producción se habilitará en un paso posterior.";

const ITEMS = [
  {
    id: "materia-prima",
    texto: "Materia prima",
    ruta: "/produccion/materia-prima",
    disponible: true,
  },
  { id: "ordenes", texto: "Órdenes de producción", disponible: false },
  { id: "maquinas", texto: "Máquinas", disponible: false },
];

const claseBase =
  "inline-flex items-center gap-1.5 border-b-2 px-1 pb-2.5 text-sm font-medium whitespace-nowrap transition-colors duration-120 focus-visible:outline-marca";

export function NavegacionProduccion() {
  const mostrarAviso = useAviso((s) => s.mostrar);

  return (
    <nav
      aria-label="Subvistas de Producción"
      className="mb-5 flex flex-wrap gap-x-5 gap-y-1 border-b border-borde"
    >
      {ITEMS.map((item) =>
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
