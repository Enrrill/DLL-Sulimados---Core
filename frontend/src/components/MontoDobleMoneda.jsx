const formatoNumero = new Intl.NumberFormat("es-VE", {
minimumFractionDigits: 2,
maximumFractionDigits: 2,
});

export function MontoDobleMoneda({
montoUsd = 0,
tasaCambio = 36.5,
alineacion = "right",
className = "",
}) {
const usd = Number(montoUsd) || 0;
  const bs = usd * (Number(tasaCambio) || 0);

const alineacionClase =
    alineacion === "left"
    ? "items-start text-left"
    : alineacion === "center"
        ? "items-center text-center"
        : "items-end text-right";

return (
    <div className={`flex flex-col leading-tight ${alineacionClase} ${className}`}>
    <span className="font-semibold text-texto">
        $ {formatoNumero.format(usd)}
    </span>
    <span className="text-xs text-texto-secundario">
        Bs. {formatoNumero.format(bs)}
    </span>
    </div>
);
}