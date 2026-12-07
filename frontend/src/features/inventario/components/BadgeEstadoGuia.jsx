/**
 * BadgeEstadoGuia.jsx — Estado de una guía de transferencia con color
 * semántico: borrador neutro, tránsito azul, recibida verde y rechazada roja.
 */

import {
  ESTILOS_ESTADO_GUIA,
  estadoGuia,
  nombreEstadoGuia,
} from "../utils/guias";

export function BadgeEstadoGuia({ guia }) {
  const estado = estadoGuia(guia);
  const clase = ESTILOS_ESTADO_GUIA[estado] ?? "bg-chip text-texto-secundario";

  return (
    <span
      className={`inline-flex rounded-campo px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${clase}`}
      title={nombreEstadoGuia(guia)}
    >
      {nombreEstadoGuia(guia)}
    </span>
  );
}
