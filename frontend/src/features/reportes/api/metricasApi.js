import { http } from "../../../services/http";

/**
 * Métricas generales (solo administradores).
 *
 *   GET /api/v1/reports/metrics/?anio&mes
 *
 * Con VITE_AUTH_MOCK=true no se llama a la API.
 */
export async function obtenerMetricas() {
  if (import.meta.env.VITE_AUTH_MOCK === "true") return null;
  const { data } = await http.get("/reports/metrics/");
  return data;
}
