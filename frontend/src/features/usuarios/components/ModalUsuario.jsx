import { useState } from "react";
import { Button } from "../../../components/Button";
import { CampoSelect } from "../../../components/CampoSelect";
import { Modal } from "../../../components/Modal";
import { PasswordField } from "../../../components/PasswordField";
import { TextField } from "../../../components/TextField";
import { ROLES_USUARIO } from "../api/usuariosService";

const ID_FORMULARIO = "form-usuario";

function idLocal(usuario) {
  return usuario?.local ?? usuario?.local_info?.id ?? "";
}

function valoresIniciales(usuario) {
  return {
    nombre_usuario: usuario?.nombre_usuario ?? "",
    correo: usuario?.correo ?? "",
    nombre: usuario?.nombre ?? "",
    apellido: usuario?.apellido ?? "",
    rol: usuario?.rol ?? "vendedor",
    local: idLocal(usuario) != null ? String(idLocal(usuario)) : "",
    es_global: usuario ? Boolean(usuario.es_global) || usuario.rol === "admin" : false,
    password: "",
    confirmar_password: "",
  };
}

export function ModalUsuario({ usuario = null, locales = [], onGuardar, onCerrar }) {
  const editando = Boolean(usuario?.id);
  const [datos, setDatos] = useState(() => valoresIniciales(usuario));
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState("");
  const [enviando, setEnviando] = useState(false);

  const esAdmin = datos.rol === "admin";
  const global = esAdmin || datos.es_global;

  const opcionesLocal = locales.map((local) => ({
    valor: String(local.id),
    etiqueta:
      local.codigo && local.nombre
        ? `${local.codigo} - ${local.nombre}`
        : local.nombre || local.codigo || `Local ${local.id}`,
  }));

  if (datos.local && !opcionesLocal.some((opcion) => opcion.valor === datos.local)) {
    const actual = usuario?.local_info;
    opcionesLocal.unshift({
      valor: datos.local,
      etiqueta: actual
        ? `${actual.codigo} - ${actual.nombre}`
        : `Local ${datos.local}`,
    });
  }

  function cambiar(campo, valor) {
    setDatos((previos) => {
      const siguiente = { ...previos, [campo]: valor };

      if (campo === "rol" && valor === "admin") {
        siguiente.es_global = true;
        siguiente.local = "";
      }

      return siguiente;
    });
    setErrores((previos) => ({ ...previos, [campo]: undefined }));
    setErrorServidor("");
  }

  function validar() {
    const nuevos = {};

    if (!datos.nombre_usuario.trim()) nuevos.nombre_usuario = "Este campo es obligatorio.";
    if (!datos.correo.trim()) nuevos.correo = "Este campo es obligatorio.";
    if (!editando && !datos.password) nuevos.password = "Este campo es obligatorio.";
    if (datos.password && datos.password !== datos.confirmar_password) {
      nuevos.confirmar_password = "Las contraseñas no coinciden.";
    }
    if (!global && !datos.local) nuevos.local = "Selecciona el local del usuario.";

    return nuevos;
  }

  async function enviar(evento) {
    evento.preventDefault();

    const nuevos = validar();
    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    const cuerpo = {
      nombre_usuario: datos.nombre_usuario.trim(),
      correo: datos.correo.trim(),
      nombre: datos.nombre.trim(),
      apellido: datos.apellido.trim(),
      rol: datos.rol,
      es_global: global,
      local: global ? null : datos.local,
    };

    if (!editando) cuerpo.password = datos.password;

    setEnviando(true);
    const resultado = await onGuardar(cuerpo);
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(resultado?.mensaje || "No se pudo guardar el usuario.");
      setErrores(resultado?.errores ?? {});
    }
  }

  return (
    <Modal
      titulo={editando ? "Editar usuario" : "Nuevo usuario"}
      descripcion="El rol y el alcance determinan a qué locales y módulos puede acceder."
      onCerrar={onCerrar}
      ancho="lg"
      pie={
        <>
          <Button variant="secondary" inline onClick={onCerrar}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form={ID_FORMULARIO}
            inline
            loading={enviando}
            loadingText="Guardando…"
          >
            {editando ? "Guardar cambios" : "Crear usuario"}
          </Button>
        </>
      }
    >
      <form id={ID_FORMULARIO} onSubmit={enviar} noValidate className="flex flex-col gap-5">
        {errorServidor && (
          <p
            role="alert"
            className="rounded-campo border border-peligro/40 bg-peligro-fondo px-4 py-3 text-sm text-peligro"
          >
            {errorServidor}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Usuario *"
            value={datos.nombre_usuario}
            onChange={(e) => cambiar("nombre_usuario", e.target.value)}
            error={errores.nombre_usuario}
            autoComplete="off"
            spellCheck={false}
            autoFocus
          />
          <TextField
            label="Correo *"
            type="email"
            value={datos.correo}
            onChange={(e) => cambiar("correo", e.target.value)}
            error={errores.correo}
            autoComplete="off"
          />
          <TextField
            label="Nombre"
            value={datos.nombre}
            onChange={(e) => cambiar("nombre", e.target.value)}
            error={errores.nombre}
            autoComplete="off"
          />
          <TextField
            label="Apellido"
            value={datos.apellido}
            onChange={(e) => cambiar("apellido", e.target.value)}
            error={errores.apellido}
            autoComplete="off"
          />
          <CampoSelect
            label="Rol *"
            opciones={ROLES_USUARIO}
            value={datos.rol}
            onChange={(e) => cambiar("rol", e.target.value)}
            error={errores.rol}
          />
          <CampoSelect
            label="Local"
            opciones={opcionesLocal}
            placeholder={global ? "Todos los locales" : "Selecciona el local"}
            value={datos.local}
            onChange={(e) => cambiar("local", e.target.value)}
            disabled={global}
            error={errores.local}
          />
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-campo border border-borde-fuerte bg-superficie px-3 py-2.5">
          <input
            type="checkbox"
            checked={global}
            onChange={(e) => cambiar("es_global", e.target.checked)}
            disabled={esAdmin}
            className="mt-0.5 size-4 cursor-pointer accent-marca disabled:cursor-default"
          />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-texto">Alcance global</span>
            <span className="text-xs text-texto-secundario">
              Puede consultar y operar en todos los locales. El rol admin siempre es global.
            </span>
          </span>
        </label>

        {!editando && (
          <div className="grid gap-4 sm:grid-cols-2">
            <PasswordField
              label="Contraseña *"
              value={datos.password}
              onChange={(e) => cambiar("password", e.target.value)}
              error={errores.password}
              autoComplete="new-password"
            />
            <PasswordField
              label="Confirmar contraseña *"
              value={datos.confirmar_password}
              onChange={(e) => cambiar("confirmar_password", e.target.value)}
              error={errores.confirmar_password}
              autoComplete="new-password"
            />
          </div>
        )}

        {editando && (
          <p className="text-xs leading-4 text-texto-secundario">
            Para cambiar la contraseña usa la acción “Restablecer contraseña” en la tabla.
          </p>
        )}
      </form>
    </Modal>
  );
}
