import { useAuth } from "../../../hooks/useAuth";
import { SinPermiso } from "../../../components/SinPermiso";

/** Muestra la página solo si el rol está permitido; si no, un aviso. */
export function RutaPorRol({ roles, children }) {
  const rol = useAuth((s) => s.usuario?.rol);

  if (!roles.includes(rol)) {
    return (
      <SinPermiso
        detalle={`Esta sección está reservada a: ${roles.join(", ")}.`}
      />
    );
  }

  return children;
}
