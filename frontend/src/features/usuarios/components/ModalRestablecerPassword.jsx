import { useState } from "react";
import { Button } from "../../../components/Button";
import { Modal } from "../../../components/Modal";
import { PasswordField } from "../../../components/PasswordField";

const ID_FORMULARIO = "form-restablecer-password";

export function ModalRestablecerPassword({ usuario, onGuardar, onCerrar }) {
  const [password, setPassword] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState("");
  const [enviando, setEnviando] = useState(false);

  function cambiar(campo, valor, setter) {
    setter(valor);
    setErrores((previos) => ({ ...previos, [campo]: undefined }));
    setErrorServidor("");
  }

  async function enviar(evento) {
    evento.preventDefault();
    const nuevos = {};

    if (!password) nuevos.password = "Escribe la nueva contraseña.";
    if (password !== confirmar) nuevos.confirmar = "Las contraseñas no coinciden.";

    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    setEnviando(true);
    const resultado = await onGuardar(password);
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(resultado?.mensaje || "No se pudo restablecer la contraseña.");
      setErrores(resultado?.errores ?? {});
    }
  }

  return (
    <Modal
      titulo="Restablecer contraseña"
      descripcion={`Se cerrarán las sesiones abiertas de ${usuario?.nombre_usuario ?? "este usuario"}.`}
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
            Restablecer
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
          label="Nueva contraseña *"
          value={password}
          onChange={(e) => cambiar("password", e.target.value, setPassword)}
          error={errores.password}
          autoComplete="new-password"
          autoFocus
        />
        <PasswordField
          label="Confirmar contraseña *"
          value={confirmar}
          onChange={(e) => cambiar("confirmar", e.target.value, setConfirmar)}
          error={errores.confirmar}
          autoComplete="new-password"
        />
      </form>
    </Modal>
  );
}
