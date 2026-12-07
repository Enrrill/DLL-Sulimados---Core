/**
 * ModalAjusteStock.jsx — Entradas y salidas rápidas de existencias.
 *
 * Flujo:
 *   1. Elegir un ítem existente (producto o materia prima).
 *   2. Indicar si es una entrada (+) o una salida (−).
 *   3. Escribir la cantidad y el motivo.
 *   4. Revisar el stock resultante antes de confirmar.
 *
 * Validaciones (Zod + React Hook Form):
 *   - Ítem obligatorio.
 *   - Cantidad numérica y mayor que 0.
 *   - En una salida, la cantidad no puede superar el stock disponible.
 *
 * Props:
 *   items     : object[] — todos los ítems (productos y materia prima)
 *   onGuardar : fn(id, delta, motivo)
 *   onCerrar  : fn
 */

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "../../../components/Button";
import { TextField } from "../../../components/TextField";
import { useAviso } from "../../../hooks/useAviso";
import { cantidad as formatoCantidad } from "../../../utils/formato";
import { MOTIVOS_AJUSTE } from "../utils/catalogos";
import { CampoOpciones } from "../../../components/CampoOpciones";
import { CampoSelect } from "../../../components/CampoSelect";
import { Modal } from "../../../components/Modal";

const ID_FORMULARIO = "form-ajuste-stock";

const esquemaAjuste = z.object({
  itemId: z.string().min(1, "Selecciona el ítem que deseas ajustar."),
  direccion: z.enum(["entrada", "salida"]),
  cantidad: z
    .string()
    .trim()
    .min(1, "Ingresa la cantidad a mover.")
    .refine((valor) => !Number.isNaN(Number(valor)), "Ingresa una cantidad válida.")
    .refine((valor) => Number(valor) > 0, "La cantidad debe ser mayor que 0.")
    .transform((valor) => Number(valor)),
  motivo: z.string().min(1, "Selecciona un motivo."),
});

const OPCIONES_DIRECCION = [
  {
    valor: "entrada",
    etiqueta: "Entrada",
    descripcion: "Suma existencias",
  },
  {
    valor: "salida",
    etiqueta: "Salida",
    descripcion: "Resta existencias",
  },
];

export function ModalAjusteStock({ items = [], onGuardar, onCerrar }) {
  const mostrarAviso = useAviso((s) => s.mostrar);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(esquemaAjuste),
    defaultValues: {
      itemId: "",
      direccion: "entrada",
      cantidad: "",
      motivo: "",
    },
    mode: "onTouched",
  });

  const itemId = useWatch({ control, name: "itemId" });
  const direccion = useWatch({ control, name: "direccion" });
  const cantidadTexto = useWatch({ control, name: "cantidad" });

  const itemSeleccionado = items.find(
    (item) => String(item.id) === String(itemId)
  );
  const stockActual = Number(itemSeleccionado?.cantidad) || 0;
  const cantidadNumero = Number(cantidadTexto);
  const cantidadValida =
    Number.isFinite(cantidadNumero) && cantidadNumero > 0;
  const resultante = cantidadValida
    ? direccion === "entrada"
      ? stockActual + cantidadNumero
      : stockActual - cantidadNumero
    : stockActual;

  function enviar(datos) {
    const seleccionado = items.find(
      (item) => String(item.id) === String(datos.itemId)
    );

    if (!seleccionado) {
      setError("itemId", {
        type: "manual",
        message: "Selecciona un ítem válido.",
      });
      mostrarAviso("Selecciona un ítem válido para ajustar.", {
        tono: "peligro",
      });
      return;
    }

    const stock = Number(seleccionado.cantidad) || 0;
    const cantidadMovimiento = Number(datos.cantidad);

    if (datos.direccion === "salida" && cantidadMovimiento > stock) {
      setError("cantidad", {
        type: "max",
        message: `Solo hay ${formatoCantidad(stock)} ${seleccionado.unidad_medida} disponibles.`,
      });
      mostrarAviso("No hay stock suficiente para registrar esa salida.", {
        tono: "peligro",
      });
      return;
    }

    onGuardar(
      seleccionado.id,
      datos.direccion === "entrada" ? cantidadMovimiento : -cantidadMovimiento,
      datos.motivo
    );
  }

  /* ── Sin ítems en la pestaña activa ─────────────────────────────── */
  if (items.length === 0) {
    return (
      <Modal
        titulo="Ajustar stock"
        onCerrar={onCerrar}
        ancho="md"
        pie={
          <Button variant="secondary" inline onClick={onCerrar}>
            Entendido
          </Button>
        }
      >
        <p className="text-sm leading-5 text-texto-secundario">
          No hay productos ni materias primas para ajustar. Crea primero un
          ítem en el inventario.
        </p>
      </Modal>
    );
  }

  return (
    <Modal
      titulo="Ajustar stock"
      descripcion="Registra una entrada o salida rápida de existencias de cualquier producto o materia prima."
      onCerrar={onCerrar}
      ancho="md"
      pie={
        <>
          <Button variant="secondary" inline onClick={onCerrar}>
            Cancelar
          </Button>
          <Button type="submit" form={ID_FORMULARIO} inline>
            {direccion === "entrada" ? "Registrar entrada" : "Registrar salida"}
          </Button>
        </>
      }
    >
      <form
        id={ID_FORMULARIO}
        onSubmit={handleSubmit(enviar, () =>
          mostrarAviso("Revisa los campos marcados en rojo.", {
            tono: "peligro",
          })
        )}
        noValidate
        className="flex flex-col gap-5"
      >
        <input type="hidden" {...register("direccion")} />

        {/* ── Ítem a ajustar ───────────────────────────────────────── */}
        <CampoSelect
          label={
            <>
              Ítem
              <span className="text-peligro" aria-hidden="true">
                {" "}
                *
              </span>
            </>
          }
          opciones={items.map((item) => ({
            valor: String(item.id),
            etiqueta: `${item.descripcion} · ${formatoCantidad(item.cantidad)} ${item.unidad_medida} · ${
              item.tipo === "MATERIAL" ? "Materia prima" : "Producto"
            }`,
          }))}
          placeholder="Selecciona un ítem"
          error={errors.itemId?.message}
          autoFocus
          {...register("itemId")}
        />

        {/* ── Dirección del movimiento ─────────────────────────────── */}
        <CampoOpciones
          label="Tipo de movimiento"
          opciones={OPCIONES_DIRECCION}
          valor={direccion}
          onChange={(valor) =>
            setValue("direccion", valor, { shouldValidate: true })
          }
          error={errors.direccion?.message}
        />

        {/* ── Cantidad y motivo ────────────────────────────────────── */}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={
              <>
                Cantidad
                <span className="text-peligro" aria-hidden="true">
                  {" "}
                  *
                </span>
              </>
            }
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            placeholder="0"
            error={errors.cantidad?.message}
            trailing={
              itemSeleccionado ? (
                <span className="pr-1 text-xs text-texto-secundario">
                  {itemSeleccionado.unidad_medida}
                </span>
              ) : null
            }
            {...register("cantidad")}
          />

          <CampoSelect
            label={
              <>
                Motivo
                <span className="text-peligro" aria-hidden="true">
                  {" "}
                  *
                </span>
              </>
            }
            opciones={MOTIVOS_AJUSTE}
            placeholder="Selecciona un motivo"
            error={errors.motivo?.message}
            {...register("motivo")}
          />
        </div>

        {/* ── Vista previa del stock resultante ────────────────────── */}
        <div
          className={`rounded-campo border px-4 py-3 ${
            resultante < 0
              ? "border-peligro/40 bg-peligro-fondo"
              : "border-borde bg-superficie-suave"
          }`}
        >
          {itemSeleccionado ? (
            <>
              <p className="text-xs leading-4 text-texto-secundario">
                Stock resultante
              </p>
              <p
                className={`mt-0.5 text-lg leading-6 font-semibold tabular-nums ${
                  resultante < 0 ? "text-peligro" : "text-texto"
                }`}
              >
                {formatoCantidad(resultante)}{" "}
                <span className="text-xs font-normal text-texto-secundario">
                  {itemSeleccionado.unidad_medida}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] leading-4 text-texto-secundario">
                Stock actual: {formatoCantidad(stockActual)}{" "}
                {itemSeleccionado.unidad_medida} ·{" "}
                {direccion === "entrada" ? "+" : "−"}
                {cantidadValida ? formatoCantidad(cantidadNumero) : "0"}
              </p>

              {resultante < 0 && (
                <p className="mt-1 text-[11px] leading-4 font-medium text-peligro">
                  La salida supera el stock disponible.
                </p>
              )}
            </>
          ) : (
            <p className="text-xs leading-4 text-texto-secundario">
              Selecciona un ítem y una cantidad para ver el stock resultante.
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}
