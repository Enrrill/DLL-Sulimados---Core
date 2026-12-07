/**
 * ModalNivelMinimo.jsx — Alta y edición de niveles mínimos por local.
 *
 * POST /api/v1/inventory/niveles-minimos/
 * PATCH /api/v1/inventory/niveles-minimos/{id}/
 *
 * El backend solo acepta `local`, `material` XOR `producto` y
 * `cantidad_minima_alerta` al crear; en la edición únicamente se actualiza
 * `cantidad_minima_alerta`.
 */

import { useState } from "react";
import { Button } from "../../../components/Button";
import { TextField } from "../../../components/TextField";
import { idRelacion } from "../utils/relaciones";
import { CampoSelect } from "../../../components/CampoSelect";
import { Modal } from "../../../components/Modal";

const ID_FORMULARIO = "form-nivel-minimo";

function numero(valor) {
  return Number(String(valor ?? "").replace(",", "."));
}

function esDecimalNoNegativo(valor) {
  const texto = String(valor ?? "").trim();
  if (texto === "") return false;
  return !Number.isNaN(numero(texto)) && numero(texto) >= 0;
}

export function ModalNivelMinimo({
  nivel = null,
  opcionesLocal = [],
  opcionesMaterial = [],
  onGuardar,
  onCerrar,
}) {
  const editando = Boolean(nivel?.id);

  const localId = idRelacion(nivel, "local");
  const materialId = idRelacion(nivel, "material");
  const productoId = idRelacion(nivel, "producto");
  const esProducto = materialId == null && productoId != null;

  const [datos, setDatos] = useState(() => ({
    local: localId != null ? String(localId) : "",
    material: materialId != null ? String(materialId) : "",
    cantidad_minima_alerta:
      nivel?.cantidad_minima_alerta != null
        ? String(nivel.cantidad_minima_alerta)
        : "",
  }));
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState("");
  const [enviando, setEnviando] = useState(false);

  const nombreProducto = [
    nivel?.producto?.codigo ?? nivel?.producto_codigo,
    nivel?.producto?.nombre ?? nivel?.producto_nombre,
  ]
    .filter(Boolean)
    .join(" - ");

  function cambiar(campo, valor) {
    setDatos((previos) => ({ ...previos, [campo]: valor }));
    setErrores((previos) => ({ ...previos, [campo]: undefined }));
    setErrorServidor("");
  }

  async function enviar(evento) {
    evento.preventDefault();
    const nuevos = {};

    if (!editando && !datos.local) nuevos.local = "Selecciona el local.";
    if (!editando && !datos.material) nuevos.material = "Selecciona el material.";
    if (!esDecimalNoNegativo(datos.cantidad_minima_alerta)) {
      nuevos.cantidad_minima_alerta =
        "Ingresa una cantidad mínima mayor o igual a 0.";
    }

    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    const cuerpo = {
      cantidad_minima_alerta: datos.cantidad_minima_alerta.trim(),
    };

    if (!editando) {
      cuerpo.local = datos.local;
      cuerpo.material = datos.material;
    }

    setEnviando(true);
    const resultado = await onGuardar(cuerpo);
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(resultado?.mensaje || "No se pudo guardar el nivel mínimo.");
    }
  }

  return (
    <Modal
      titulo={editando ? "Editar nivel mínimo" : "Nuevo nivel mínimo"}
      descripcion="Define el umbral de reposición de un material en un local."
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
            {editando ? "Guardar cambios" : "Crear nivel"}
          </Button>
        </>
      }
    >
      <form
        id={ID_FORMULARIO}
        onSubmit={enviar}
        noValidate
        className="flex flex-col gap-5"
      >
        {errorServidor && (
          <p
            role="alert"
            className="rounded-campo border border-peligro/40 bg-peligro-fondo px-4 py-3 text-sm text-peligro"
          >
            {errorServidor}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <CampoSelect
            label="Local *"
            opciones={opcionesLocal}
            placeholder="Selecciona el local"
            value={datos.local}
            onChange={(e) => cambiar("local", e.target.value)}
            disabled={editando}
            error={errores.local}
          />

          {esProducto ? (
            <TextField
              label="Producto"
              value={nombreProducto || `Producto ${productoId}`}
              disabled
              readOnly
            />
          ) : (
            <CampoSelect
              label="Material *"
              opciones={opcionesMaterial}
              placeholder="Selecciona el material"
              value={datos.material}
              onChange={(e) => cambiar("material", e.target.value)}
              disabled={editando}
              error={errores.material}
            />
          )}
        </div>

        <TextField
          label="Cantidad mínima de alerta *"
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          value={datos.cantidad_minima_alerta}
          onChange={(e) => cambiar("cantidad_minima_alerta", e.target.value)}
          placeholder="0.0000"
          error={errores.cantidad_minima_alerta}
          autoFocus
        />

        {editando && (
          <p className="text-xs leading-4 text-texto-secundario">
            El local y el material no se modifican en la edición. Para cambiarlos,
            elimina este nivel y crea uno nuevo.
          </p>
        )}
      </form>
    </Modal>
  );
}
