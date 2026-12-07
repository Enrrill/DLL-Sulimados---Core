import { useAviso } from "../hooks/useAviso";

/** Colores por tono del aviso (mantiene el oscuro original como "info"). */
const TONOS = {
  info: "bg-texto text-white",
  exito: "bg-exito text-white",
  alerta: "bg-alerta text-white",
  peligro: "bg-peligro text-white",
};

/** Muestra el mensaje de useAviso. Va una sola vez, en el AppShell. */
export function Aviso() {
  const { texto, tono, visible } = useAviso();

  return (
    <div
      role={tono === "peligro" ? "alert" : "status"}
      aria-atomic="true"
      aria-hidden={!visible}
      className={`pointer-events-none fixed bottom-6 left-1/2 z-50 max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-campo px-4 py-2.5 text-sm shadow-tarjeta transition-[opacity,translate] duration-200 motion-reduce:transition-none ${
        TONOS[tono] ?? TONOS.info
      } ${visible ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"}`}
    >
      {texto}
    </div>
  );
}
