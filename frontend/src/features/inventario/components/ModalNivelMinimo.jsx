/**
 * ModalNivelMinimo.jsx — Alta y edición de niveles mínimos por local.
 *
 * POST /api/v1/inventory/niveles-minimos/
 * PATCH /api/v1/inventory/niveles-minimos/{id}/
 *
 * El contrato base expone `cantidad_minima_alerta`; además se envían los
 * alias `stock_minimo`, `stock_maximo` y `punto_reorden` para tolerar la
 * variante de contrato que usa esos nombres. Los campos no reconocidos son
 * ignorados por DRF.
 *
 * En edición, el local y el material/producto no se modifican: solo los
 * umbrales.
 */

import { useState } from "react";
import { Button } from "../../../components/Button";
import { TextField } from "../../../components/TextField";
import { idRelacion } from "../utils/relaciones";
import { CampoSelect } from "./CampoSelect";
import { Modal } from "./Modal";

const ID_FORMULARIO = "form-nivel-minimo";

function numero(valor) {
  return Number(String(valor ?? "").replace(",", "."));
}

function esDecimalNoNegativo(valor) {
  const texto = String(valor ?? "").trim();
  if (texto === "") return false;
  return !Number.isNaN(numero(texto)) && numero(texto) >= 0;
}

function esDecimalVacioONoNegativo(valor) {
  const texto = String(valor ?? "").trim();
  if (texto === "") return true;
  return !Number.isNaN(numero(texto)) && numero(texto) >= 0;
}

/** Valor inicial de un umbral (tolera alias de la API). */
function umbralInicial(nivel, campos, defecto = "") {
  for (const campo of campos) {
    const valor = nivel?.[campo];
    if (valor !== undefined && valor !== null && valor !== "") return String(valor);
  }
  return defecto;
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
    stock_minimo: umbralInicial(nivel, [
      "stock_minimo",
      "cantidad_minima_alerta",
    ]),
    stock_maximo: umbralInicial(nivel, ["stock_maximo"]),
    punto_reorden: umbralInicial(nivel, ["punto_reorden"]),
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
    if (!esDecimalNoNegativo(datos.stock_minimo)) {
      nuevos.stock_minimo = "Ingresa un stock mínimo mayor o igual a 0.";
    }
    if (!esDecimalVacioONoNegativo(datos.stock_maximo)) {
      nuevos.stock_maximo = "El stock máximo debe ser mayor o igual a 0.";
    }
    if (!esDecimalVacioONoNegativo(datos.punto_reorden)) {
      nuevos.punto_reorden = "El punto de reorden debe ser mayor o igual a 0.";
    }

    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    const minimo = datos.stock_minimo.trim();
    const cuerpo = {
      cantidad_minima_alerta: minimo,
      stock_minimo: minimo,
    };

    if (!editando) {
      cuerpo.local = datos.local;
      cuerpo.material = datos.material;
    }

    const maximo = datos.stock_maximo.trim();
    const reorden = datos.punto_reorden.trim();
    if (maximo !== "") cuerpo.stock_maximo = maximo;
    if (reorden !== "") cuerpo.punto_reorden = reorden;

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

        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            label="Stock mínimo *"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={datos.stock_minimo}
            onChange={(e) => cambiar("stock_minimo", e.target.value)}
            placeholder="0.0000"
            error={errores.stock_minimo}
            autoFocus
          />

          <TextField
            label="Stock máximo"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={datos.stock_maximo}
            onChange={(e) => cambiar("stock_maximo", e.target.value)}
            placeholder="Opcional"
            error={errores.stock_maximo}
          />

          <TextField
            label="Punto de reorden"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={datos.punto_reorden}
            onChange={(e) => cambiar("punto_reorden", e.target.value)}
            placeholder="Opcional"
            error={errores.punto_reorden}
          />
        </div>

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
