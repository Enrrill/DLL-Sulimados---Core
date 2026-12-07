/**
 * ModalCatalogo.jsx — Alta y edición de entidades del catálogo (RF-10).
 *
 * Un único formulario declarativo cubre las ocho entidades del catálogo:
 * producto, material, variante, servicio, categoría, subcategoría, unidad de
 * medida y talla. Los campos, las etiquetas y los valores iniciales se
 * resuelven con el esquema de la entidad.
 *
 * Las restricciones únicas (código, SKU, nombre + tipo, etc.) las valida el
 * backend; sus mensajes se muestran sin reintentar.
 */

import { useState } from "react";
import { Button } from "../../../components/Button";
import { CampoSelect } from "../../../components/CampoSelect";
import { Modal } from "../../../components/Modal";
import { TextAreaField } from "../../../components/TextAreaField";
import { TextField } from "../../../components/TextField";

const ID_FORMULARIO = "form-catalogo";

const TIPOS_PRODUCTO = [
  { valor: "TERMINADO", etiqueta: "Producto terminado" },
  { valor: "SEMITERMINADO", etiqueta: "Producto semiterminado" },
  { valor: "SERVICIO", etiqueta: "Servicio" },
];

const TIPOS_CATEGORIA = [
  { valor: "MATERIAL", etiqueta: "Material" },
  { valor: "PRODUCTO", etiqueta: "Producto" },
  { valor: "SERVICIO", etiqueta: "Servicio" },
];

const TITULOS = {
  producto: "producto",
  material: "material",
  variante: "variante",
  servicio: "servicio",
  categoria: "categoría",
  subcategoria: "subcategoría",
  unidad: "unidad de medida",
  talla: "talla",
};

/** Campos del formulario por entidad. */
function camposDe(entidad, opciones, extra) {
  switch (entidad) {
    case "producto":
      return [
        {
          nombre: "codigo",
          etiqueta: "Código",
          requerido: true,
          placeholder: "PRO-001",
        },
        {
          nombre: "nombre",
          etiqueta: "Nombre",
          requerido: true,
          placeholder: "Franela deportiva",
        },
        {
          nombre: "descripcion",
          etiqueta: "Descripción",
          tipo: "textarea",
          placeholder: "Detalle opcional del producto",
        },
        {
          nombre: "subcategoria",
          etiqueta: "Subcategoría",
          tipo: "select",
          opciones: opciones.subcategorias,
          placeholder: "Sin subcategoría",
        },
        {
          nombre: "tipo",
          etiqueta: "Tipo",
          tipo: "select",
          opciones: TIPOS_PRODUCTO,
          requerido: true,
        },
      ];

    case "material":
      return [
        {
          nombre: "codigo",
          etiqueta: "Código",
          requerido: true,
          placeholder: "VIN-001",
        },
        {
          nombre: "nombre",
          etiqueta: "Nombre",
          requerido: true,
          placeholder: "Vinil textil",
        },
        {
          nombre: "categoria",
          etiqueta: "Categoría",
          tipo: "select",
          opciones: opciones.categoriasMaterial,
          placeholder: "Selecciona una categoría",
          requerido: true,
        },
        {
          nombre: "unidad_medida",
          etiqueta: "Unidad de medida",
          tipo: "select",
          opciones: opciones.unidades,
          placeholder: "Selecciona una unidad",
          requerido: true,
        },
        {
          nombre: "stock_minimo_global",
          etiqueta: "Stock mínimo global",
          tipo: "numero",
          nullable: true,
          placeholder: "0",
          ayuda: "Opcional. Umbral de reposición a nivel global.",
        },
        {
          nombre: "es_continuo",
          etiqueta: "Es continuo",
          tipo: "checkbox",
          ayuda: "Telas y rollos que se miden por longitud.",
        },
      ];

    case "variante": {
      const campos = [
        {
          nombre: "sku",
          etiqueta: "SKU",
          requerido: true,
          placeholder: "PRO-001-M-AZUL",
        },
        {
          nombre: "talla",
          etiqueta: "Talla",
          tipo: "select",
          opciones: opciones.tallas,
          placeholder: "Sin talla",
        },
        {
          nombre: "color",
          etiqueta: "Color",
          placeholder: "Azul",
        },
        {
          nombre: "codigo_barras",
          etiqueta: "Código de barras",
          placeholder: "Opcional",
        },
      ];

      if (!extra?.productoId) {
        campos.unshift({
          nombre: "producto",
          etiqueta: "Producto",
          tipo: "select",
          opciones: opciones.productos,
          placeholder: "Selecciona un producto",
          requerido: true,
        });
      }

      return campos;
    }

    case "servicio":
      return [
        {
          nombre: "nombre",
          etiqueta: "Nombre",
          requerido: true,
          placeholder: "Sublimación por metro",
        },
        {
          nombre: "descripcion",
          etiqueta: "Descripción",
          tipo: "textarea",
          placeholder: "Detalle del servicio",
        },
        {
          nombre: "unidad_medida",
          etiqueta: "Unidad de medida",
          tipo: "select",
          opciones: opciones.unidades,
          placeholder: "Sin unidad",
        },
      ];

    case "categoria":
      return [
        {
          nombre: "nombre",
          etiqueta: "Nombre",
          requerido: true,
          placeholder: "Productos terminados",
        },
        {
          nombre: "tipo",
          etiqueta: "Tipo",
          tipo: "select",
          opciones: TIPOS_CATEGORIA,
          requerido: true,
        },
      ];

    case "subcategoria":
      return [
        {
          nombre: "categoria",
          etiqueta: "Categoría",
          tipo: "select",
          opciones: opciones.categorias,
          placeholder: "Selecciona una categoría",
          requerido: true,
        },
        {
          nombre: "nombre",
          etiqueta: "Nombre",
          requerido: true,
          placeholder: "Franelas",
        },
      ];

    case "unidad":
      return [
        {
          nombre: "codigo",
          etiqueta: "Código",
          requerido: true,
          placeholder: "pza",
        },
        {
          nombre: "nombre",
          etiqueta: "Nombre",
          requerido: true,
          placeholder: "Piezas",
        },
        {
          nombre: "permite_decimales",
          etiqueta: "Permite decimales",
          tipo: "checkbox",
        },
      ];

    case "talla":
      return [
        {
          nombre: "codigo",
          etiqueta: "Código",
          requerido: true,
          placeholder: "M",
        },
        {
          nombre: "nombre",
          etiqueta: "Nombre",
          requerido: true,
          placeholder: "Mediana",
        },
        {
          nombre: "orden",
          etiqueta: "Orden",
          tipo: "numero",
          entero: true,
          placeholder: "0",
        },
      ];

    default:
      return [];
  }
}

/** Valores iniciales del formulario según el registro a editar. */
function valoresIniciales(entidad, item, extra) {
  const base = {
    producto: {
      codigo: item?.codigo ?? "",
      nombre: item?.nombre ?? "",
      descripcion: item?.descripcion ?? "",
      subcategoria: item?.subcategoria_id ? String(item.subcategoria_id) : "",
      tipo: item?.tipo ?? "TERMINADO",
    },
    material: {
      codigo: item?.codigo ?? "",
      nombre: item?.nombre ?? "",
      categoria: item?.categoria_id ? String(item.categoria_id) : "",
      unidad_medida: item?.unidad_medida_id
        ? String(item.unidad_medida_id)
        : "",
      stock_minimo_global: item?.stock_minimo_global ?? "",
      es_continuo: Boolean(item?.es_continuo),
    },
    variante: {
      producto: extra?.productoId
        ? String(extra.productoId)
        : item?.producto_id
          ? String(item.producto_id)
          : "",
      sku: item?.sku ?? "",
      talla: item?.talla_id ? String(item.talla_id) : "",
      color: item?.color ?? "",
      codigo_barras: item?.codigo_barras ?? "",
    },
    servicio: {
      nombre: item?.nombre ?? "",
      descripcion: item?.descripcion ?? "",
      unidad_medida: item?.unidad_medida_id
        ? String(item.unidad_medida_id)
        : "",
    },
    categoria: {
      nombre: item?.nombre ?? "",
      tipo: item?.tipo ?? "PRODUCTO",
    },
    subcategoria: {
      categoria: item?.categoria ? String(item.categoria) : "",
      nombre: item?.nombre ?? "",
    },
    unidad: {
      codigo: item?.codigo ?? "",
      nombre: item?.nombre ?? "",
      permite_decimales: item?.permite_decimales ?? true,
    },
    talla: {
      codigo: item?.codigo ?? "",
      nombre: item?.nombre ?? "",
      orden: item?.orden != null ? String(item.orden) : "0",
    },
  };

  return base[entidad] ?? {};
}

function esNumeroNoNegativo(valor) {
  const texto = String(valor ?? "").trim().replace(",", ".");
  if (texto === "") return true;
  return !Number.isNaN(Number(texto)) && Number(texto) >= 0;
}

export function ModalCatalogo({
  entidad,
  item = null,
  extra = {},
  opciones = {},
  onGuardar,
  onCerrar,
}) {
  const editando = Boolean(item?.id);
  const campos = camposDe(entidad, opciones, extra);

  const [datos, setDatos] = useState(() =>
    valoresIniciales(entidad, item, extra)
  );
  const [errores, setErrores] = useState({});
  const [errorServidor, setErrorServidor] = useState("");
  const [enviando, setEnviando] = useState(false);

  const titulo = `${editando ? "Editar" : "Nuevo"} ${TITULOS[entidad] ?? "registro"}`;

  function cambiar(campo, valor) {
    setDatos((previos) => ({ ...previos, [campo]: valor }));
    setErrores((previos) => ({ ...previos, [campo]: undefined }));
    setErrorServidor("");
  }

  function validar() {
    const nuevos = {};

    campos.forEach((campo) => {
      const valor = datos[campo.nombre];

      if (campo.requerido && !String(valor ?? "").trim()) {
        nuevos[campo.nombre] = "Este campo es obligatorio.";
        return;
      }

      if (campo.tipo === "numero" && !esNumeroNoNegativo(valor)) {
        nuevos[campo.nombre] = "Ingresa un número mayor o igual a 0.";
        return;
      }

      if (
        campo.entero &&
        String(valor ?? "").trim() !== "" &&
        !Number.isInteger(Number(String(valor).replace(",", ".")))
      ) {
        nuevos[campo.nombre] = "Ingresa un número entero.";
      }
    });

    return nuevos;
  }

  async function enviar(evento) {
    evento.preventDefault();

    const nuevos = validar();
    if (Object.keys(nuevos).length > 0) {
      setErrores(nuevos);
      return;
    }

    const cuerpo = {};

    campos.forEach((campo) => {
      const valor = datos[campo.nombre];

      if (campo.tipo === "checkbox") {
        cuerpo[campo.nombre] = Boolean(valor);
        return;
      }

      if (valor === "" || valor == null) {
        /* Los campos opcionales anulables se envían como null para poder limpiarlos al editar. */
        if (campo.tipo === "select" || campo.nullable) {
          cuerpo[campo.nombre] = null;
        }
        return;
      }

      cuerpo[campo.nombre] =
        campo.tipo === "numero"
          ? String(valor).trim().replace(",", ".")
          : valor;
    });

    /* El producto de una variante puede venir preseleccionado. */
    if (entidad === "variante" && extra?.productoId && !cuerpo.producto) {
      cuerpo.producto = extra.productoId;
    }

    setEnviando(true);
    const resultado = await onGuardar(entidad, cuerpo);
    setEnviando(false);

    if (!resultado?.ok) {
      setErrorServidor(
        resultado?.mensaje || "No se pudo guardar el registro."
      );
      setErrores(resultado?.errores ?? {});
    }
  }

  return (
    <Modal
      titulo={titulo}
      descripcion="Las definiciones del catálogo se comparten con Inventario, Compras y Producción."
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
            {editando ? "Guardar cambios" : "Crear registro"}
          </Button>
        </>
      }
    >
      <form
        id={ID_FORMULARIO}
        onSubmit={enviar}
        noValidate
        className="flex flex-col gap-4"
      >
        {errorServidor && (
          <p
            role="alert"
            className="rounded-campo border border-peligro bg-peligro-fondo px-3 py-2 text-sm text-peligro"
          >
            {errorServidor}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {campos.map((campo) => {
            const props = {
              label: campo.etiqueta,
              error: errores[campo.nombre],
            };

            if (campo.tipo === "textarea") {
              return (
                <TextAreaField
                  key={campo.nombre}
                  {...props}
                  className="sm:col-span-2"
                  value={datos[campo.nombre] ?? ""}
                  placeholder={campo.placeholder}
                  onChange={(e) => cambiar(campo.nombre, e.target.value)}
                />
              );
            }

            if (campo.tipo === "select") {
              return (
                <CampoSelect
                  key={campo.nombre}
                  {...props}
                  opciones={campo.opciones ?? []}
                  placeholder={campo.placeholder}
                  value={datos[campo.nombre] ?? ""}
                  onChange={(e) => cambiar(campo.nombre, e.target.value)}
                />
              );
            }

            if (campo.tipo === "checkbox") {
              return (
                <label
                  key={campo.nombre}
                  className="flex cursor-pointer items-start gap-3 rounded-campo border border-borde-fuerte bg-superficie px-3 py-2.5 sm:col-span-2"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(datos[campo.nombre])}
                    onChange={(e) =>
                      cambiar(campo.nombre, e.target.checked)
                    }
                    className="mt-0.5 size-4 cursor-pointer accent-marca"
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium text-texto">
                      {campo.etiqueta}
                    </span>
                    {campo.ayuda && (
                      <span className="text-xs text-texto-secundario">
                        {campo.ayuda}
                      </span>
                    )}
                  </span>
                </label>
              );
            }

            return (
              <div key={campo.nombre} className="flex flex-col gap-1.5">
                <TextField
                  {...props}
                  type={campo.tipo === "numero" ? "text" : "text"}
                  inputMode={campo.tipo === "numero" ? "decimal" : undefined}
                  value={datos[campo.nombre] ?? ""}
                  placeholder={campo.placeholder}
                  onChange={(e) => cambiar(campo.nombre, e.target.value)}
                />
                {campo.ayuda && (
                  <p className="text-xs leading-4 text-texto-secundario">
                    {campo.ayuda}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </form>
    </Modal>
  );
}
