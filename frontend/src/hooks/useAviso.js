import { create } from "zustand";

/**
 * Mensaje flotante abajo al centro (components/Aviso.jsx).
 *
 *   const mostrar = useAviso((s) => s.mostrar);
 *   mostrar("Pedido guardado");
 *   mostrar("No hay stock suficiente", { tono: "peligro" });
 *   mostrar("Ítem creado", { tono: "exito", duracion: 3500 });
 *
 * Tonos disponibles: "info" (default), "exito", "alerta", "peligro".
 * Por compatibilidad, el segundo argumento también acepta un número de
 * milisegundos: mostrar("Texto", 1500).
 */
let temporizador;

export const useAviso = create((set) => ({
  texto: "",
  tono: "info",
  visible: false,

  mostrar: (texto, opciones = {}) => {
    const configuracion =
      typeof opciones === "number" ? { duracion: opciones } : (opciones ?? {});
    const { tono = "info", duracion = 2800 } = configuracion;

    clearTimeout(temporizador);
    set({ texto, tono, visible: true });
    temporizador = setTimeout(() => set({ visible: false }), duracion);
  },
}));
