import { useState } from "react";
import { Button } from "../../../components/Button";
import { Modal } from "../../../components/Modal";
import { PasswordField } from "../../../components/PasswordField";

const ID_FORMULARIO = "form-cambiar-password";

export function ModalCambiarPassword({ onGuardar, onCerrar }) {
  const [datos, setDatos] = useState({ password_actual: "", password_nuevo: "", confirmar: "" });
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState("");
  const [enviando, setEnviando] = useState(false);

  function cambiar(campo, valor) {
    setDatos((previos) => ({ ...previos, [campo]: valor }));
    setErrores((previos) => ({ ...previos, [campo]: undefined }));
    setErrorServidor("");
  }

  async function enviar(evento) {
    evento.preventDefault();
    const nuevos = {};

    if (!datos.password_actual) nuevos.password_actual = "Escribe tu contraseña actual.";
    if (!datos.password_nuevo) nuevos.password_nuevo = "Escribe la nueva contraseña.";
    if (datos.password_nuevo !== datos.confirmar) {
      nuevos.confirmar = "Las contraseñas no coinciden.";
    }

    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    setEnviando(true);
    const resultado = await onGuardar({
      password_actual: datos.password_actual,
      password_nuevo: datos.password_nuevo,
    });
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(resultado?.mensaje || "No se pudo cambiar la contraseña.");
      setErrores(resultado?.errores ?? {});
    }
  }

  return (
    <Modal
      titulo="Cambiar contraseña"
      descripcion="Al cambiarla se cerrarán tus otras sesiones y volverás a iniciar sesión."
      onCerrar={onCerrar}
      ancho="sm"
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
            Cambiar contraseña
          </Button>
        </>
      }
    >
      <form id={ID_FORMULARIO} onSubmit={enviar} noValidate className="flex flex-col gap-4">
        {errorServidor && (
          <p
            role="alert"
            className="rounded-campo border border-peligro/40 bg-peligro-fondo px-4 py-3 text-sm text-peligro"
          >
            {errorServidor}
          </p>
        )}

        <PasswordField
          label="Contraseña actual *"
          value={datos.password_actual}
          onChange={(e) => cambiar("password_actual", e.target.value)}
          error={errores.password_actual}
          autoComplete="current-password"
          autoFocus
        />
        <PasswordField
          label="Nueva contraseña *"
          value={datos.password_nuevo}
          onChange={(e) => cambiar("password_nuevo", e.target.value)}
          error={errores.password_nuevo}
          autoComplete="new-password"
        />
        <PasswordField
          label="Confirmar nueva contraseña *"
          value={datos.confirmar}
          onChange={(e) => cambiar("confirmar", e.target.value)}
          error={errores.confirmar}
          autoComplete="new-password"
        />
      </form>
    </Modal>
  );
}
