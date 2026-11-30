/**
 * ModalProducto.jsx — Formulario de creación y edición de productos/insumos.
 *
 * Modos:
 *   - "nuevo"  : registra un producto terminado o una materia prima.
 *   - "editar" : precarga el ítem seleccionado y guarda los cambios.
 *
 * Validaciones (Zod + React Hook Form):
 *   - Descripción obligatoria (mínimo 2 caracteres).
 *   - Tipo, categoría, color y unidad de medida obligatorios.
 *   - Cantidad, stock mínimo y precio numéricos y no negativos.
 *   - La categoría debe pertenecer al tipo de ítem elegido.
 *
 * Props:
 *   modo        : "nuevo" | "editar"
 *   item        : object — ítem a editar (solo en modo "editar")
 *   tipoInicial : "PRODUCTO" | "MATERIAL" — pestaña activa al crear
 *   onGuardar   : fn(datos)
 *   onCerrar    : fn
 */

import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "../../../components/Button";
import { TextField } from "../../../components/TextField";
import { useAviso } from "../../../hooks/useAviso";
import {
  CATEGORIAS_POR_TIPO,
  COLORES,
  etiquetaTipo,
  hexDeColor,
  UNIDADES_MEDIDA,
} from "../utils/catalogos";
import { CampoOpciones } from "./CampoOpciones";
import { CampoSelect } from "./CampoSelect";
import { Modal } from "./Modal";

const ID_FORMULARIO = "form-producto";

/** Campo numérico obligatorio guardado como texto en el formulario. */
const numeroRequerido = (mensajeVacio, mensajeNegativo) =>
  z
    .string()
    .trim()
    .min(1, mensajeVacio)
    .refine((valor) => !Number.isNaN(Number(valor)), mensajeVacio)
    .refine((valor) => Number(valor) >= 0, mensajeNegativo)
    .transform((valor) => Number(valor));

const crearEsquemaProducto = (categoriaOriginal) =>
  z
    .object({
      tipo: z.enum(["PRODUCTO", "MATERIAL"]),
      descripcion: z
        .string()
        .trim()
        .min(2, "Escribe una descripción de al menos 2 caracteres.")
        .max(120, "La descripción no puede superar los 120 caracteres."),
      categoria: z.string().min(1, "Selecciona una categoría."),
      color: z.string().min(1, "Selecciona un color."),
      cantidad: numeroRequerido(
        "Ingresa la cantidad inicial.",
        "La cantidad no puede ser negativa."
      ),
      unidad_medida: z.string().min(1, "Selecciona una unidad de medida."),
      stock_minimo: numeroRequerido(
        "Ingresa el stock mínimo.",
        "El stock mínimo no puede ser negativo."
      ),
      precio: numeroRequerido(
        "Ingresa el precio unitario.",
        "El precio no puede ser negativo."
      ),
    })
    .refine(
      (datos) =>
        (CATEGORIAS_POR_TIPO[datos.tipo] ?? []).includes(datos.categoria) ||
        (typeof categoriaOriginal === "string" &&
          datos.categoria === categoriaOriginal),
      {
        message: "Selecciona una categoría válida para el tipo de ítem.",
        path: ["categoria"],
      }
    );

/** Opciones del selector de tipo de ítem. */
const OPCIONES_TIPO = [
  {
    valor: "PRODUCTO",
    etiqueta: "Producto terminado",
    descripcion: "Listo para la venta",
  },
  {
    valor: "MATERIAL",
    etiqueta: "Materia prima",
    descripcion: "Insumo de producción",
  },
];

/** Asterisco de campo obligatorio. */
const Requerido = () => (
  <span className="text-peligro" aria-hidden="true">
    {" "}
    *
  </span>
);

export function ModalProducto({
  modo = "nuevo",
  item,
  tipoInicial = "PRODUCTO",
  onGuardar,
  onCerrar,
}) {
  const esEdicion = modo === "editar" && Boolean(item);
  const mostrarAviso = useAviso((s) => s.mostrar);

  const categoriaOriginal = esEdicion ? (item?.categoria ?? null) : null;
  const esquema = useMemo(
    () => crearEsquemaProducto(categoriaOriginal),
    [categoriaOriginal]
  );

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(esquema),
    defaultValues: esEdicion
      ? {
          tipo: item.tipo,
          descripcion: item.descripcion ?? "",
          categoria: item.categoria ?? "",
          color: item.color ?? "",
          cantidad: String(item.cantidad ?? ""),
          unidad_medida: item.unidad_medida ?? "unidad",
          stock_minimo: String(item.stock_minimo ?? ""),
          precio: String(item.precio ?? ""),
        }
      : {
          tipo: tipoInicial,
          descripcion: "",
          categoria: "",
          color: "",
          cantidad: "",
          unidad_medida: "unidad",
          stock_minimo: "",
          precio: "",
        },
    mode: "onTouched",
  });

  const tipo = watch("tipo");
  const color = watch("color");

  /* ── Opciones dinámicas: conserva valores antiguos al editar ── */
  const opcionesCategoria = useMemo(() => {
    const base = CATEGORIAS_POR_TIPO[tipo] ?? [];
    if (esEdicion && item?.categoria && !base.includes(item.categoria)) {
      return [item.categoria, ...base];
    }
    return base;
  }, [tipo, esEdicion, item]);

  const opcionesColor = useMemo(() => {
    const nombres = COLORES.map((colorItem) => colorItem.nombre);
    if (esEdicion && item?.color && !nombres.includes(item.color)) {
      return [item.color, ...nombres];
    }
    return nombres;
  }, [esEdicion, item]);

  const opcionesUnidad = useMemo(() => {
    if (
      esEdicion &&
      item?.unidad_medida &&
      !UNIDADES_MEDIDA.includes(item.unidad_medida)
    ) {
      return [item.unidad_medida, ...UNIDADES_MEDIDA];
    }
    return UNIDADES_MEDIDA;
  }, [esEdicion, item]);

  function cambiarTipo(nuevoTipo) {
    if (nuevoTipo === tipo) return;
    setValue("tipo", nuevoTipo, { shouldDirty: true });
    setValue("categoria", "", { shouldDirty: true });
  }

  function enviar(datos) {
    onGuardar({
      ...datos,
      descripcion: datos.descripcion.trim(),
      cantidad: Number(datos.cantidad),
      stock_minimo: Number(datos.stock_minimo),
      precio: Number(datos.precio).toFixed(2),
      color_hex:
        esEdicion && item?.color === datos.color
          ? item.color_hex
          : hexDeColor(datos.color),
    });
  }

  const titulo = esEdicion
    ? `Editar ${tipo === "MATERIAL" ? "materia prima" : "producto"}`
    : `Nuevo ${tipo === "MATERIAL" ? "insumo de materia prima" : "producto terminado"}`;

  return (
    <Modal
      titulo={titulo}
      descripcion="Los campos marcados con * son obligatorios."
      onCerrar={onCerrar}
      ancho="lg"
      pie={
        <>
          <Button variant="secondary" inline onClick={onCerrar}>
            Cancelar
          </Button>
          <Button type="submit" form={ID_FORMULARIO} inline>
            {esEdicion ? "Guardar cambios" : "Crear ítem"}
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
        <input type="hidden" {...register("tipo")} />

        {/* ── Tipo de ítem (solo al crear) ─────────────────────────── */}
        {esEdicion ? (
          <div className="flex flex-wrap items-center gap-2 rounded-campo bg-superficie-suave px-3 py-2 text-xs text-texto-secundario">
            <span>Tipo de ítem:</span>
            <span className="font-medium text-texto">
              {etiquetaTipo(item.tipo)}
            </span>
            <span className="text-borde-fuerte">·</span>
            <span>El tipo no se puede cambiar al editar.</span>
          </div>
        ) : (
          <CampoOpciones
            label={
              <>
                Tipo de ítem
                <Requerido />
              </>
            }
            opciones={OPCIONES_TIPO}
            valor={tipo}
            onChange={cambiarTipo}
            error={errors.tipo?.message}
          />
        )}

        {/* ── Descripción ──────────────────────────────────────────── */}
        <TextField
          label={
            <>
              Descripción
              <Requerido />
            </>
          }
          type="text"
          placeholder="Ej. Taza personalizada 11 oz"
          autoComplete="off"
          required
          error={errors.descripcion?.message}
          autoFocus
          {...register("descripcion")}
        />

        {/* ── Categoría y color ────────────────────────────────────── */}
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoSelect
            label={
              <>
                Categoría
                <Requerido />
              </>
            }
            opciones={opcionesCategoria}
            placeholder="Selecciona una categoría"
            error={errors.categoria?.message}
            {...register("categoria")}
          />

          <CampoSelect
            label={
              <>
                Color
                <Requerido />
              </>
            }
            opciones={opcionesColor}
            placeholder="Selecciona un color"
            error={errors.color?.message}
            labelAside={
              <span
                className="inline-block size-3 rounded-full border border-borde"
                style={{ backgroundColor: hexDeColor(color) }}
                aria-hidden="true"
              />
            }
            {...register("color")}
          />
        </div>

        {/* ── Existencias ──────────────────────────────────────────── */}
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            label={
              <>
                {esEdicion ? "Cantidad" : "Cantidad inicial"}
                <Requerido />
              </>
            }
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            placeholder="0"
            error={errors.cantidad?.message}
            {...register("cantidad")}
          />

          <CampoSelect
            label={
              <>
                Unidad de medida
                <Requerido />
              </>
            }
            opciones={opcionesUnidad}
            placeholder="Selecciona una unidad"
            error={errors.unidad_medida?.message}
            {...register("unidad_medida")}
          />

          <TextField
            label={
              <>
                Stock mínimo
                <Requerido />
              </>
            }
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            placeholder="0"
            error={errors.stock_minimo?.message}
            {...register("stock_minimo")}
          />
        </div>

        {/* ── Precio ───────────────────────────────────────────────── */}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={
              <>
                Precio unitario
                <Requerido />
              </>
            }
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            placeholder="0.00"
            error={errors.precio?.message}
            trailing={
              <span className="pr-1 text-xs text-texto-secundario">USD</span>
            }
            {...register("precio")}
          />

          <p className="self-end pb-2 text-xs leading-4 text-texto-secundario">
            El precio se usa para calcular el valor total del inventario.
          </p>
        </div>
      </form>
    </Modal>
  );
}
