import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../hooks/useAuth";
import { obtenerMetricas } from "../api/metricasApi";

/** Métricas del mes actual; solo se piden si el usuario es administrador. */
export function useMetricas() {
  const esAdmin = useAuth((estado) => estado.usuario?.rol === "admin");

  return useQuery({
    queryKey: ["reportes", "metricas"],
    queryFn: obtenerMetricas,
    enabled: esAdmin,
  });
}
