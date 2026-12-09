import { http } from "../../../services/http";
import { peticion } from "../../../services/errores";

const PERFIL = "/core/perfil/";
const CAMBIAR_PASSWORD = "/core/perfil/cambiar-password/";

export async function consultarPerfil() {
  const { data } = await peticion(
    http.get(PERFIL),
    "No se pudo cargar el perfil."
  );
  return data;
}

export async function actualizarPerfil(datos) {
  const { data } = await peticion(
    http.patch(PERFIL, datos),
    "No se pudo actualizar el perfil."
  );
  return data;
}

export async function cambiarPassword(datos) {
  const { data } = await peticion(
    http.post(CAMBIAR_PASSWORD, datos),
    "No se pudo cambiar la contraseña."
  );
  return data;
}
