import { useState } from "react";
import { Button } from "../../../components/Button";
import { CampoSelect } from "../../../components/CampoSelect";
import { Modal } from "../../../components/Modal";
import { TextField } from "../../../components/TextField";
import { CARGOS_TRABAJADOR } from "../api/rrhhService";

const ID_FORMULARIO = "form-trabajador";

function hoy() {
  const fecha = new Date();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

function valoresIniciales(trabajador) {
  return {
    nombre_completo: trabajador?.nombre_completo ?? "",
    cargo: trabajador?.cargo ?? "IMPRESOR",
    telefono: trabajador?.telefono ?? "",
    correo: trabajador?.correo ?? "",
    fecha_ingreso: trabajador?.fecha_ingreso?.slice(0, 10) ?? hoy(),
    usuario: trabajador?.usuario ?? "",
  };
}

export function ModalTrabajador({
  trabajador = null,
  usuarios = [],
  esAdmin = false,
  onGuardar,
  onCerrar,
}) {
  const editando = Boolean(trabajador?.id);
  const [datos, setDatos] = useState(() => valoresIniciales(trabajador));
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState("");
  const [enviando, setEnviando] = useState(false);

  const opcionesUsuario = usuarios.map((usuario) => ({
    valor: String(usuario.id),
    etiqueta: `${usuario.nombre_usuario}${usuario.correo ? ` · ${usuario.correo}` : ""}`,
  }));

  if (datos.usuario && !opcionesUsuario.some((opcion) => opcion.valor === String(datos.usuario))) {
    const actual = trabajador?.usuario_info;
    opcionesUsuario.unshift({
      valor: String(datos.usuario),
      etiqueta: actual
        ? `${actual.nombre_usuario}${actual.correo ? ` · ${actual.correo}` : ""}`
        : `Usuario ${datos.usuario}`,
    });
  }

  function cambiar(campo, valor) {
    setDatos((previos) => ({ ...previos, [campo]: valor }));
    setErrores((previos) => ({ ...previos, [campo]: undefined }));
    setErrorServidor("");
  }

  async function enviar(evento) {
    evento.preventDefault();
    const nuevos = {};

    if (!datos.nombre_completo.trim()) nuevos.nombre_completo = "Este campo es obligatorio.";
    if (!datos.cargo) nuevos.cargo = "Selecciona el cargo.";
    if (!datos.fecha_ingreso) nuevos.fecha_ingreso = "Este campo es obligatorio.";

    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    const cuerpo = {
      nombre_completo: datos.nombre_completo.trim(),
      cargo: datos.cargo,
      telefono: datos.telefono.trim(),
      correo: datos.correo.trim(),
      fecha_ingreso: datos.fecha_ingreso,
    };

    if (esAdmin) cuerpo.usuario = datos.usuario ? datos.usuario : null;

    setEnviando(true);
    const resultado = await onGuardar(cuerpo);
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(resultado?.mensaje || "No se pudo guardar el trabajador.");
      setErrores(resultado?.errores ?? {});
    }
  }

  return (
    <Modal
      titulo={editando ? "Editar trabajador" : "Nuevo trabajador"}
      descripcion={
        esAdmin
          ? "Puedes vincular el trabajador con un usuario del sistema si tiene acceso."
          : "Al guardar, el trabajador quedará asignado a tu local."
      }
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
            {editando ? "Guardar cambios" : "Crear trabajador"}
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
            label="Nombre completo *"
            value={datos.nombre_completo}
            onChange={(e) => cambiar("nombre_completo", e.target.value)}
            error={errores.nombre_completo}
            className="sm:col-span-2"
            autoFocus
          />
          <CampoSelect
            label="Cargo *"
            opciones={CARGOS_TRABAJADOR}
            value={datos.cargo}
            onChange={(e) => cambiar("cargo", e.target.value)}
            error={errores.cargo}
          />
          <TextField
            label="Fecha de ingreso *"
            type="date"
            value={datos.fecha_ingreso}
            onChange={(e) => cambiar("fecha_ingreso", e.target.value)}
            error={errores.fecha_ingreso}
          />
          <TextField
            label="Teléfono"
            value={datos.telefono}
            onChange={(e) => cambiar("telefono", e.target.value)}
            error={errores.telefono}
            autoComplete="tel"
          />
          <TextField
            label="Correo"
            type="email"
            value={datos.correo}
            onChange={(e) => cambiar("correo", e.target.value)}
            error={errores.correo}
            autoComplete="email"
          />

          {esAdmin ? (
            <CampoSelect
              label="Usuario del sistema"
              opciones={opcionesUsuario}
              placeholder="Sin usuario vinculado"
              value={datos.usuario ? String(datos.usuario) : ""}
              onChange={(e) => cambiar("usuario", e.target.value)}
              error={errores.usuario}
              className="sm:col-span-2"
            />
          ) : (
            editando &&
            trabajador?.usuario_info && (
              <div className="sm:col-span-2 rounded-campo border border-borde bg-fondo px-3 py-2.5 text-sm">
                <p className="text-xs font-medium text-texto-secundario uppercase">
                  Usuario vinculado
                </p>
                <p className="mt-0.5">{trabajador.usuario_info.nombre_usuario}</p>
              </div>
            )
          )}
        </div>
      </form>
    </Modal>
  );
}
