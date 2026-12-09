import { useState } from "react";
import { Button } from "../../../components/Button";
import { CampoSelect } from "../../../components/CampoSelect";
import { Modal } from "../../../components/Modal";

const ID_FORMULARIO = "form-asignacion-local";

function etiquetaLocal(local, respaldo) {
  if (local) {
    return [local.codigo, local.nombre].filter(Boolean).join(" - ");
  }
  return `Local ${respaldo}`;
}

export function ModalAsignaciones({
  trabajador,
  locales = [],
  onAgregar,
  onReactivar,
  onPrincipal,
  onQuitar,
  onCerrar,
}) {
  const asignaciones = trabajador?.asignaciones ?? [];
  const activas = asignaciones.filter((asignacion) => asignacion.activo);
  const tienePrincipal = activas.some((asignacion) => asignacion.es_principal);

  const [datos, setDatos] = useState({
    local: "",
    es_principal: !tienePrincipal,
  });
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [porQuitar, setPorQuitar] = useState(null);

  const localesDisponibles = locales
    .filter((local) => !asignaciones.some((asignacion) => asignacion.local === local.id))
    .map((local) => ({
      valor: String(local.id),
      etiqueta: etiquetaLocal(local, local.id),
    }));

  const ordenadas = [...asignaciones].sort((a, b) => {
    if (a.activo !== b.activo) return a.activo ? -1 : 1;
    if (a.es_principal !== b.es_principal) return a.es_principal ? -1 : 1;
    return String(a.local_info?.codigo ?? "").localeCompare(
      String(b.local_info?.codigo ?? ""),
      "es"
    );
  });

  function cambiar(campo, valor) {
    setDatos((previos) => ({ ...previos, [campo]: valor }));
    setErrores((previos) => ({ ...previos, [campo]: undefined }));
    setErrorServidor("");
  }

  async function agregar(evento) {
    evento.preventDefault();

    if (!datos.local) {
      setErrores({ local: "Selecciona el local." });
      return;
    }

    setEnviando(true);
    const resultado = await onAgregar({
      local: datos.local,
      es_principal: datos.es_principal,
    });
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(resultado?.mensaje || "No se pudo asignar el local.");
      setErrores(resultado?.errores ?? {});
      return;
    }

    setDatos({ local: "", es_principal: false });
  }

  async function ejecutar(operacion) {
    setErrorServidor("");
    setEnviando(true);
    const resultado = await operacion();
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(resultado?.mensaje || "No se pudo actualizar la asignación.");
    }
    return resultado;
  }

  async function confirmarBaja() {
    const resultado = await ejecutar(() => onQuitar(porQuitar));
    if (resultado?.ok) setPorQuitar(null);
  }

  return (
    <Modal
      titulo={`Locales de ${trabajador?.nombre_completo ?? "trabajador"}`}
      descripcion="Un trabajador puede atender varios locales; solo uno debe ser el principal."
      onCerrar={onCerrar}
      ancho="lg"
      pie={
        <Button variant="secondary" inline onClick={onCerrar}>
          Cerrar
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        {errorServidor && (
          <p
            role="alert"
            className="rounded-campo border border-peligro/40 bg-peligro-fondo px-4 py-3 text-sm text-peligro"
          >
            {errorServidor}
          </p>
        )}

        {porQuitar && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-campo border border-peligro/40 bg-peligro-fondo px-4 py-3 text-sm text-peligro"
          >
            <span>
              ¿Dar de baja la asignación a{" "}
              <strong>{etiquetaLocal(porQuitar.local_info, porQuitar.local)}</strong>?
            </span>
            <span className="flex gap-2">
              <button
                type="button"
                onClick={() => setPorQuitar(null)}
                className="h-8 cursor-pointer rounded-campo border border-peligro/40 bg-superficie px-3 text-xs font-medium"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarBaja}
                disabled={enviando}
                className="h-8 cursor-pointer rounded-campo border border-transparent bg-peligro px-3 text-xs font-medium text-white disabled:opacity-50"
              >
                Confirmar baja
              </button>
            </span>
          </div>
        )}

        <div className="overflow-hidden rounded-campo border border-borde">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-borde bg-superficie-suave">
                <th className="px-3 py-2.5 text-left text-xs font-medium text-texto-secundario">Local</th>
                <th className="px-3 py-2.5 text-left text-xs font-medium text-texto-secundario">Estado</th>
                <th className="px-3 py-2.5 text-center text-xs font-medium text-texto-secundario">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {ordenadas.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-3 py-8 text-center text-texto-secundario">
                    El trabajador todavía no tiene locales asignados.
                  </td>
                </tr>
              )}

              {ordenadas.map((asignacion) => (
                <tr key={asignacion.id} className="border-t border-borde">
                  <td className="px-3 py-3">
                    <p className="font-medium text-texto">
                      {etiquetaLocal(asignacion.local_info, asignacion.local)}
                    </p>
                    {asignacion.es_principal && (
                      <span className="mt-1 inline-block rounded-full bg-marca-fondo px-2 py-0.5 text-[11px] font-semibold text-marca">
                        Principal
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        asignacion.activo
                          ? "bg-exito-fondo text-exito"
                          : "bg-chip text-texto-secundario"
                      }`}
                    >
                      {asignacion.activo ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {asignacion.activo ? (
                        <>
                          {!asignacion.es_principal && (
                            <button
                              type="button"
                              disabled={enviando}
                              onClick={() => ejecutar(() => onPrincipal(asignacion))}
                              className="h-7 cursor-pointer rounded-campo border border-borde-fuerte bg-superficie px-2 text-xs font-medium hover:bg-fondo disabled:opacity-50"
                            >
                              Hacer principal
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPorQuitar(asignacion)}
                            className="h-7 cursor-pointer rounded-campo border border-peligro/40 bg-peligro-fondo px-2 text-xs font-medium text-peligro hover:bg-peligro/10"
                          >
                            Dar de baja
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={enviando}
                          onClick={() => ejecutar(() => onReactivar(asignacion))}
                          className="h-7 cursor-pointer rounded-campo border border-borde-fuerte bg-superficie px-2 text-xs font-medium hover:bg-fondo disabled:opacity-50"
                        >
                          Reactivar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form
          id={ID_FORMULARIO}
          onSubmit={agregar}
          noValidate
          className="rounded-campo border border-borde bg-fondo/60 px-4 py-4"
        >
          <h3 className="text-sm font-semibold text-texto">Agregar local</h3>
          <p className="mt-0.5 text-xs text-texto-secundario">
            Solo aparecen locales activos que el trabajador aún no tiene asignados.
          </p>

          <div className="mt-3 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <CampoSelect
              label="Local"
              opciones={localesDisponibles}
              placeholder={
                localesDisponibles.length === 0
                  ? "No hay locales disponibles"
                  : "Selecciona el local"
              }
              value={datos.local}
              onChange={(e) => cambiar("local", e.target.value)}
              error={errores.local}
              disabled={localesDisponibles.length === 0}
            />

            <label className="flex h-9 cursor-pointer items-center gap-2 text-sm text-texto">
              <input
                type="checkbox"
                checked={datos.es_principal}
                onChange={(e) => cambiar("es_principal", e.target.checked)}
                className="size-4 cursor-pointer accent-marca"
              />
              Principal
            </label>

            <Button
              type="submit"
              inline
              loading={enviando}
              loadingText="Asignando…"
              disabled={localesDisponibles.length === 0}
            >
              Asignar local
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
