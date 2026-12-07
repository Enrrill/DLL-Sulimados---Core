/**
 * MateriaPrimaPage.jsx — Pantalla `/produccion/materia-prima`.
 *
 * Workspace operativo de la materia prima: consulta lotes por local y permite
 * entrada, consumo y desperdicio según RBAC. Reutiliza `ContenidoLotes`
 * (mismo hook y mismos endpoints de `/inventory/lotes/`).
 *
 * El catálogo de materiales se define en `/catalogo`; el saldo por local se
 * consulta en `/inventario`.
 */

import { ContenidoLotes } from "../../inventario/components/ContenidoLotes";
import { NavegacionProduccion } from "../components/NavegacionProduccion";

export function MateriaPrimaPage() {
  return (
    <ContenidoLotes
      titulo="Producción · Materia prima"
      navegacion={NavegacionProduccion}
      descripcion="Lotes y consumo de materiales. La definición del material vive en Catálogo y el saldo por local en Inventario."
    />
  );
}
