/**
 * BadgeEstadoLote.jsx — Estado del lote con color semántico.
 *
 * `DESPERDICIO` es visualmente el estado más severo: la pantalla de lotes
 * muestra además su `motivo_desperdicio`.
 */

const ESTILOS = {
  DISPONIBLE: "bg-exito-fondo text-exito",
  CONSIGNADO: "bg-info-fondo text-info",
  EN_TRANSITO: "bg-info-fondo text-info",
  RESERVADO: "bg-alerta-fondo text-alerta",
  DANADO: "bg-peligro-fondo text-peligro",
  VENCIDO: "bg-peligro-fondo text-peligro",
  DESPERDICIO: "bg-peligro text-white",
};

export function BadgeEstadoLote({ estado }) {
  const clase = ESTILOS[estado] ?? "bg-chip text-texto-secundario";

  return (
    <span
      className={`inline-flex rounded-campo px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${clase}`}
    >
      {estado ?? "—"}
    </span>
  );
}
