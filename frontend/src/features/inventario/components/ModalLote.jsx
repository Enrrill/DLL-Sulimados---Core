/**
 * ModalLote.jsx — Alta de un lote.
 *
 * POST /api/v1/inventory/lotes/ con:
 *   material, local, numero_lote, cantidad, costo_unitario, moneda (USD|VES),
 *   fecha_vencimiento (opcional) y origen
 *   (DIRECTA | COMPRA | TRANSFERENCIA | DEVOLUCION).
 */

import { useState } from "react";
import { Button } from "../../../components/Button";
import { TextField } from "../../../components/TextField";
import { CampoSelect } from "../../../components/CampoSelect";
import { Modal } from "../../../components/Modal";
import { ORIGENES_LOTE_OPCIONES } from "../utils/lotes";

const ID_FORMULARIO = "form-crear-lote";

const MONEDAS = [
  { valor: "USD", etiqueta: "USD — Dólar" },
  { valor: "VES", etiqueta: "VES — Bolívar" },
];

function numero(valor) {
  return Number(String(valor ?? "").replace(",", "."));
}

function esNumero(valor) {
  return String(valor ?? "").trim() !== "" && !Number.isNaN(numero(valor));
}

const crearEstadoInicial = (localInicial) => ({
  material: "",
  local: localInicial ? String(localInicial) : "",
  numero_lote: "",
  cantidad: "",
  costo_unitario: "",
  moneda: "USD",
  fecha_vencimiento: "",
  origen: "DIRECTA",
});

export function ModalLote({
  opcionesMaterial = [],
  opcionesLocal = [],
  localInicial = "",
  onGuardar,
  onCerrar,
}) {
  const [datos, setDatos] = useState(() => crearEstadoInicial(localInicial));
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

    if (!datos.material) nuevos.material = "Selecciona el material.";
    if (!datos.local) nuevos.local = "Selecciona el local.";
    if (!datos.numero_lote.trim()) nuevos.numero_lote = "Ingresa el número de lote.";
    if (!esNumero(datos.cantidad) || numero(datos.cantidad) <= 0) {
      nuevos.cantidad = "Ingresa una cantidad mayor que 0.";
    }
    if (!esNumero(datos.costo_unitario) || numero(datos.costo_unitario) < 0) {
      nuevos.costo_unitario = "Ingresa un costo mayor o igual a 0.";
    }
    if (!datos.origen) nuevos.origen = "Selecciona el origen.";
    if (!datos.moneda) nuevos.moneda = "Selecciona la moneda.";

    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    setEnviando(true);
    setErrorServidor("");
    try {
      const resultado = await onGuardar({
        material: datos.material,
        local: datos.local,
        numero_lote: datos.numero_lote.trim(),
        cantidad: datos.cantidad.trim().replace(",", "."),
        costo_unitario: datos.costo_unitario.trim().replace(",", "."),
        moneda: datos.moneda,
        fecha_vencimiento: datos.fecha_vencimiento || null,
        origen: datos.origen,
      });
      if (resultado && !resultado.ok && resultado.mensaje) {
        setErrorServidor(resultado.mensaje);
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      titulo="Nuevo lote"
      descripcion="Registra el ingreso de un lote físico al inventario."
      onCerrar={onCerrar}
      ancho="lg"
      pie={
        <>
          <Button variant="secondary" inline onClick={onCerrar} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" form={ID_FORMULARIO} inline loading={enviando}>
            Crear lote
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
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoSelect
            label="Material *"
            opciones={opcionesMaterial}
            placeholder="Selecciona el material"
            value={datos.material}
            onChange={(e) => cambiar("material", e.target.value)}
            error={errores.material}
          />

          <CampoSelect
            label="Local *"
            opciones={opcionesLocal}
            placeholder="Selecciona el local"
            value={datos.local}
            onChange={(e) => cambiar("local", e.target.value)}
            error={errores.local}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Número de lote *"
            type="text"
            value={datos.numero_lote}
            onChange={(e) => cambiar("numero_lote", e.target.value)}
            placeholder="Ej. L-2026-001"
            autoComplete="off"
            error={errores.numero_lote}
            autoFocus
          />

          <TextField
            label="Cantidad *"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={datos.cantidad}
            onChange={(e) => cambiar("cantidad", e.target.value)}
            placeholder="0.0000"
            error={errores.cantidad}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            label="Costo unitario *"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={datos.costo_unitario}
            onChange={(e) => cambiar("costo_unitario", e.target.value)}
            placeholder="0.00"
            error={errores.costo_unitario}
          />

          <CampoSelect
            label="Moneda *"
            opciones={MONEDAS}
            value={datos.moneda}
            onChange={(e) => cambiar("moneda", e.target.value)}
            error={errores.moneda}
          />

          <CampoSelect
            label="Origen *"
            opciones={ORIGENES_LOTE_OPCIONES}
            value={datos.origen}
            onChange={(e) => cambiar("origen", e.target.value)}
            error={errores.origen}
          />
        </div>

        <TextField
          label="Fecha de vencimiento (opcional)"
          type="date"
          value={datos.fecha_vencimiento}
          onChange={(e) => cambiar("fecha_vencimiento", e.target.value)}
        />

        {errorServidor && (
          <p
            role="alert"
            className="rounded-campo border border-peligro/30 bg-peligro/10 px-3 py-2 text-sm text-peligro"
          >
            {errorServidor}
          </p>
        )}
      </form>
    </Modal>
  );
}
