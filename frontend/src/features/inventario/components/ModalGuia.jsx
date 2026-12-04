/**
 * ModalGuia.jsx — Alta y edición de guías de transferencia.
 *
 * POST /api/v1/inventory/guias-transferencia/
 * PUT  /api/v1/inventory/guias-transferencia/{id}/   (solo BORRADOR)
 *
 * Reglas del contrato:
 *   - `local_origen !== local_destino`.
 *   - Cada línea transporta exactamente un `lote` o una `variante`.
 *   - `cantidad > 0` y `unidad_medida` obligatoria.
 *   - En edición, las líneas conservadas envían su `id`; las omitidas se
 *     desactivan en el backend. Origen y destino son inmutables.
 *
 * El selector de lotes se alimenta de `GET /inventory/lotes/?local=<origen>`.
 */

import { useEffect, useId, useMemo, useState } from "react";
import { Button } from "../../../components/Button";
import { TextField } from "../../../components/TextField";
import {
  etiquetaLoteOpcion,
  etiquetaVarianteOpcion,
  lineasActivas,
  observacionesGuia,
  unidadDeLote,
  unidadDeVariante,
} from "../utils/guias";
import { idRelacion } from "../utils/relaciones";
import { CampoSelect } from "./CampoSelect";
import { Modal } from "./Modal";

const ID_FORMULARIO = "form-guia-transferencia";

const TIPOS_LINEA = [
  { valor: "lote", etiqueta: "Lote de material" },
  { valor: "variante", etiqueta: "Variante de producto" },
];

let secuenciaLinea = 0;

function nuevaClave() {
  secuenciaLinea += 1;
  return `linea-${secuenciaLinea}`;
}

function lineaVacia() {
  return {
    clave: nuevaClave(),
    id: null,
    tipo: "lote",
    lote: "",
    variante: "",
    cantidad: "",
    unidad_medida: "",
  };
}

/** Convierte el detalle de una guía en el estado editable del formulario. */
function lineasIniciales(guia) {
  const lineas = lineasActivas(guia);
  if (lineas.length === 0) return [lineaVacia()];

  return lineas.map((linea, indice) => {
    const varianteId = idRelacion(linea, "variante");
    const loteId = idRelacion(linea, "lote");
    const unidadId = idRelacion(linea, "unidad_medida");

    return {
      clave: `existente-${linea.id ?? indice}`,
      id: linea.id ?? null,
      tipo: varianteId != null ? "variante" : "lote",
      lote: loteId != null ? String(loteId) : "",
      variante: varianteId != null ? String(varianteId) : "",
      cantidad: linea.cantidad != null ? String(linea.cantidad) : "",
      unidad_medida: unidadId != null ? String(unidadId) : "",
    };
  });
}

function numero(valor) {
  return Number(String(valor ?? "").trim().replace(",", "."));
}

function esCantidadPositiva(valor) {
  const texto = String(valor ?? "").trim();
  if (texto === "") return false;
  const n = numero(texto);
  return Number.isFinite(n) && n > 0;
}

export function ModalGuia({
  guia = null,
  opcionesLocal = [],
  variantes = [],
  unidades = [],
  cargarLotesOrigen,
  onGuardar,
  onCerrar,
}) {
  const editando = guia?.id != null;
  const idObservaciones = useId();

  const [datos, setDatos] = useState(() => ({
    local_origen:
      idRelacion(guia, "local_origen") != null
        ? String(idRelacion(guia, "local_origen"))
        : "",
    local_destino:
      idRelacion(guia, "local_destino") != null
        ? String(idRelacion(guia, "local_destino"))
        : "",
    observaciones: observacionesGuia(guia),
  }));

  const [lineas, setLineas] = useState(() => lineasIniciales(guia));
  const [lotesCargados, setLotesCargados] = useState({ local: "", lista: [] });
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState("");
  const [enviando, setEnviando] = useState(false);

  /* ── Lotes del local de origen ─────────────────────────────────── */
  const origenId = datos.local_origen;

  useEffect(() => {
    let vigente = true;

    if (!origenId) {
      return () => {
        vigente = false;
      };
    }

    Promise.resolve(cargarLotesOrigen?.(origenId))
      .then((lista) => {
        if (vigente) setLotesCargados({ local: String(origenId), lista: lista ?? [] });
      })
      .catch(() => {
        if (vigente) setLotesCargados({ local: String(origenId), lista: [] });
      });

    return () => {
      vigente = false;
    };
  }, [origenId, cargarLotesOrigen]);

  const lotes = useMemo(
    () =>
      lotesCargados.local === String(datos.local_origen)
        ? lotesCargados.lista
        : [],
    [lotesCargados, datos.local_origen]
  );

  const opcionesLote = useMemo(
    () =>
      lotes.map((lote) => ({
        valor: lote.id,
        etiqueta: etiquetaLoteOpcion(lote),
      })),
    [lotes]
  );

  const opcionesVariante = useMemo(
    () =>
      variantes.map((variante) => ({
        valor: variante.id,
        etiqueta: etiquetaVarianteOpcion(variante),
      })),
    [variantes]
  );

  const opcionesUnidad = useMemo(
    () =>
      unidades.map((unidad) => ({
        valor: unidad.id,
        etiqueta: unidad.nombre ?? unidad.codigo ?? `Unidad ${unidad.id}`,
      })),
    [unidades]
  );

  /* ── Edición del formulario ────────────────────────────────────── */
  function cambiar(campo, valor) {
    setDatos((previos) => ({ ...previos, [campo]: valor }));
    setErrores((previos) => ({ ...previos, [campo]: undefined }));
    setErrorServidor("");
  }

  function cambiarLinea(clave, campo, valor) {
    setLineas((previas) =>
      previas.map((linea) => {
        if (linea.clave !== clave) return linea;

        const actualizada = { ...linea, [campo]: valor };

        if (campo === "tipo") {
          actualizada.lote = "";
          actualizada.variante = "";
        }

        if (campo === "lote") {
          const lote = lotes.find((elemento) => String(elemento.id) === String(valor));
          const unidad = unidadDeLote(lote);
          if (unidad != null) actualizada.unidad_medida = String(unidad);
        }

        if (campo === "variante") {
          const variante = variantes.find(
            (elemento) => String(elemento.id) === String(valor)
          );
          const unidad = unidadDeVariante(variante);
          if (unidad != null) actualizada.unidad_medida = String(unidad);
        }

        return actualizada;
      })
    );

    setErrores((previos) => {
      const copia = { ...previos };
      delete copia[`${clave}-${campo}`];
      delete copia[`${clave}-item`];
      return copia;
    });
    setErrorServidor("");
  }

  function agregarLinea() {
    setLineas((previas) => [...previas, lineaVacia()]);
  }

  function quitarLinea(clave) {
    setLineas((previas) =>
      previas.length > 1 ? previas.filter((linea) => linea.clave !== clave) : previas
    );
  }

  /* ── Validación y envío ────────────────────────────────────────── */
  function validar() {
    const nuevos = {};

    if (!datos.local_origen) {
      nuevos.local_origen = "Selecciona el local de origen.";
    }
    if (!datos.local_destino) {
      nuevos.local_destino = "Selecciona el local de destino.";
    }
    if (
      datos.local_origen &&
      datos.local_destino &&
      String(datos.local_origen) === String(datos.local_destino)
    ) {
      nuevos.local_destino = "El destino debe ser distinto del origen.";
    }

    lineas.forEach((linea) => {
      const itemId = linea.tipo === "lote" ? linea.lote : linea.variante;

      if (!itemId) {
        nuevos[`${linea.clave}-item`] =
          linea.tipo === "lote" ? "Selecciona el lote." : "Selecciona la variante.";
      }
      if (!esCantidadPositiva(linea.cantidad)) {
        nuevos[`${linea.clave}-cantidad`] = "Ingresa una cantidad mayor que 0.";
      }
      if (!linea.unidad_medida) {
        nuevos[`${linea.clave}-unidad`] = "Selecciona la unidad de medida.";
      }
    });

    return nuevos;
  }

  async function enviar(evento) {
    evento.preventDefault();
    const nuevos = validar();
    setErrores(nuevos);

    if (Object.keys(nuevos).length > 0) return;

    const cuerpo = {
      local_origen: datos.local_origen,
      local_destino: datos.local_destino,
      lineas: lineas.map((linea) => {
        const item = {
          cantidad: String(linea.cantidad).trim().replace(",", "."),
          unidad_medida: linea.unidad_medida,
        };

        if (linea.id != null) item.id = linea.id;
        if (linea.tipo === "lote") item.lote = linea.lote;
        else item.variante = linea.variante;

        return item;
      }),
    };

    const observaciones = datos.observaciones.trim();
    if (observaciones) cuerpo.observaciones = observaciones;

    setEnviando(true);
    const resultado = await onGuardar(cuerpo);
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(
        resultado?.mensaje || "No se pudo guardar la guía de transferencia."
      );
    }
  }

  return (
    <Modal
      titulo={editando ? "Editar guía de transferencia" : "Nueva guía de transferencia"}
      descripcion="Selecciona el origen, el destino y los ítems que se trasladan."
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
            {editando ? "Guardar cambios" : "Crear guía"}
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
            label="Local de origen *"
            opciones={opcionesLocal}
            placeholder="Selecciona el origen"
            value={datos.local_origen}
            onChange={(e) => cambiar("local_origen", e.target.value)}
            disabled={editando}
            error={errores.local_origen}
          />

          <CampoSelect
            label="Local de destino *"
            opciones={opcionesLocal}
            placeholder="Selecciona el destino"
            value={datos.local_destino}
            onChange={(e) => cambiar("local_destino", e.target.value)}
            disabled={editando}
            error={errores.local_destino}
          />
        </div>

        {editando && (
          <p className="text-xs leading-4 text-texto-secundario">
            El origen y el destino no se modifican en la edición. Las líneas que
            quites se desactivan al guardar.
          </p>
        )}

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-texto">Líneas a transferir</h3>
            <Button variant="secondary" inline type="button" onClick={agregarLinea}>
              + Agregar línea
            </Button>
          </div>

          {lineas.map((linea, indice) => {
            const opcionesItem =
              linea.tipo === "lote" ? opcionesLote : opcionesVariante;

            return (
              <div
                key={linea.clave}
                className="rounded-campo border border-borde bg-superficie-suave/60 p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-texto-secundario">
                    Línea {indice + 1}
                    {linea.id != null && (
                      <span className="ml-1 font-normal">(existente)</span>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => quitarLinea(linea.clave)}
                    disabled={lineas.length === 1}
                    className="h-7 cursor-pointer rounded-campo border border-peligro/40 bg-peligro-fondo px-2 text-xs font-medium text-peligro transition-colors duration-120 hover:enabled:bg-peligro/10 disabled:cursor-default disabled:opacity-40 focus-visible:outline-peligro"
                  >
                    Quitar
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[150px_1fr_150px_170px]">
                  <CampoSelect
                    label="Tipo *"
                    opciones={TIPOS_LINEA}
                    value={linea.tipo}
                    onChange={(e) =>
                      cambiarLinea(linea.clave, "tipo", e.target.value)
                    }
                  />

                  <CampoSelect
                    label={linea.tipo === "lote" ? "Lote *" : "Variante *"}
                    opciones={opcionesItem}
                    placeholder={
                      linea.tipo === "lote"
                        ? datos.local_origen
                          ? "Selecciona el lote"
                          : "Elige primero el origen"
                        : "Selecciona la variante"
                    }
                    value={linea.tipo === "lote" ? linea.lote : linea.variante}
                    onChange={(e) =>
                      cambiarLinea(
                        linea.clave,
                        linea.tipo === "lote" ? "lote" : "variante",
                        e.target.value
                      )
                    }
                    disabled={linea.tipo === "lote" && !datos.local_origen}
                    error={errores[`${linea.clave}-item`]}
                  />

                  <TextField
                    label="Cantidad *"
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={linea.cantidad}
                    onChange={(e) =>
                      cambiarLinea(linea.clave, "cantidad", e.target.value)
                    }
                    placeholder="0.0000"
                    error={errores[`${linea.clave}-cantidad`]}
                  />

                  <CampoSelect
                    label="Unidad de medida *"
                    opciones={opcionesUnidad}
                    placeholder="Selecciona"
                    value={linea.unidad_medida}
                    onChange={(e) =>
                      cambiarLinea(linea.clave, "unidad_medida", e.target.value)
                    }
                    error={errores[`${linea.clave}-unidad`]}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-2">
          <label
            htmlFor={idObservaciones}
            className="text-xs leading-4 font-medium tracking-[0.1px]"
          >
            Observaciones (opcional)
          </label>
          <textarea
            id={idObservaciones}
            rows={3}
            value={datos.observaciones}
            onChange={(e) => cambiar("observaciones", e.target.value)}
            placeholder="Motivo del traslado, instrucciones de manejo…"
            className="w-full resize-y rounded-campo border border-borde-fuerte bg-superficie px-3 py-2 text-sm text-texto transition-[border-color,box-shadow] duration-120 placeholder:text-borde-fuerte focus:border-marca-foco focus:ring-1 focus:ring-marca-foco focus:outline-none"
          />
        </div>
      </form>
    </Modal>
  );
}
