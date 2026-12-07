/**
 * LotesPage.jsx — Pantalla `/inventario/lotes`.
 *
 * Libro de lotes de materia prima. El cuerpo (filtros, tabla, modales) vive en
 * `ContenidoLotes` y se comparte con `/produccion/materia-prima`.
 */

import { ContenidoLotes } from "../components/ContenidoLotes";
import { NavegacionInventario } from "../components/NavegacionInventario";

export function LotesPage() {
  return (
    <ContenidoLotes
      titulo="Inventario · Lotes"
      navegacion={NavegacionInventario}
    />
  );
}
