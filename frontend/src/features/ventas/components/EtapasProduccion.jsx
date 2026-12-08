/**
 * Muestra el estado visual de las etapas de produccion de un pedido
 * (diseno, impresion y planchado).
 *
 * @param {Object} props - Propiedades del componente.
 * @param {string} [props.etapa_actual="diseno"] - Etapa activa ("diseno" | "impresion" | "planchado").
 * @returns {JSX.Element} Barra de progreso con las tres etapas de produccion.
 */
export function EtapasProduccion({ etapa_actual = "diseno" }) {
  const etapas = [
    { id: "diseno", etiqueta: "Diseño" },
    { id: "impresion", etiqueta: "Impresion" },
    { id: "planchado", etiqueta: "Planchado" },
  ];

  const indiceActual = Math.max(
    0,
    etapas.findIndex((etapa) => etapa.id === etapa_actual)
  );

  return (
    <div className="flex flex-wrap items-center gap-1 text-[11px]">
      {etapas.map((etapa, indice) => {
        const completada = indice < indiceActual;
        const activa = indice === indiceActual;

        let estiloClase = "bg-gray-100 text-gray-500 border-gray-200";
        if (activa) {
          estiloClase = "bg-purple-100 text-purple-800 border-purple-300 font-semibold";
        } else if (completada) {
          estiloClase = "bg-emerald-100 text-emerald-800 border-emerald-300";
        }

        return (
          <span
            key={etapa.id}
            className={`whitespace-nowrap rounded-full border px-2 py-0.5 ${estiloClase}`}
          >
            {etapa.etiqueta}
          </span>
        );
      })}
    </div>
  );
}

export default EtapasProduccion;