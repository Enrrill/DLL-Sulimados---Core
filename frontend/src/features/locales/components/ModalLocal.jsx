import { useState } from "react";
import { Button } from "../../../components/Button";
import { Modal } from "../../../components/Modal";
import { TextField } from "../../../components/TextField";

const ID_FORMULARIO = "form-local";

function valoresIniciales(local) {
  return {
    codigo: local?.codigo ?? "",
    nombre: local?.nombre ?? "",
    direccion: local?.direccion ?? "",
    telefono: local?.telefono ?? "",
    persona_contacto: local?.persona_contacto ?? "",
  };
}

export function ModalLocal({ local = null, onGuardar, onCerrar }) {
  const editando = Boolean(local?.id);
  const [datos, setDatos] = useState(() => valoresIniciales(local));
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

    if (!datos.codigo.trim()) nuevos.codigo = "Este campo es obligatorio.";
    if (!datos.nombre.trim()) nuevos.nombre = "Este campo es obligatorio.";

    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    setEnviando(true);
    const resultado = await onGuardar({
      codigo: datos.codigo.trim(),
      nombre: datos.nombre.trim(),
      direccion: datos.direccion.trim(),
      telefono: datos.telefono.trim(),
      persona_contacto: datos.persona_contacto.trim(),
    });
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(resultado?.mensaje || "No se pudo guardar el local.");
      setErrores(resultado?.errores ?? {});
    }
  }

  return (
    <Modal
      titulo={editando ? "Editar local" : "Nuevo local"}
      descripcion="Los locales se usan en inventario, ventas, producción y asignaciones de personal."
      onCerrar={onCerrar}
      ancho="md"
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
            {editando ? "Guardar cambios" : "Crear local"}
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

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Código *"
            value={datos.codigo}
            onChange={(e) => cambiar("codigo", e.target.value)}
            error={errores.codigo}
            placeholder="CCS"
            autoFocus
          />
          <TextField
            label="Nombre *"
            value={datos.nombre}
            onChange={(e) => cambiar("nombre", e.target.value)}
            error={errores.nombre}
            placeholder="Centro"
          />
          <TextField
            label="Dirección"
            value={datos.direccion}
            onChange={(e) => cambiar("direccion", e.target.value)}
            error={errores.direccion}
            className="sm:col-span-2"
          />
          <TextField
            label="Teléfono"
            value={datos.telefono}
            onChange={(e) => cambiar("telefono", e.target.value)}
            error={errores.telefono}
          />
          <TextField
            label="Persona de contacto"
            value={datos.persona_contacto}
            onChange={(e) => cambiar("persona_contacto", e.target.value)}
            error={errores.persona_contacto}
          />
        </div>
      </form>
    </Modal>
  );
}
