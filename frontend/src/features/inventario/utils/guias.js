/**
 * guias.js — Helpers de presentación para las guías de transferencia.
 *
 * El contrato documentado expone `codigo_guia`, `local_origen`,
 * `local_destino`, `estado`, `creado_en` y `lineas`. Algunos campos de apoyo
 * (`estado_nombre`, `motivo_rechazo`, `cantidad_recibida`, `observaciones`,
 * `usuario`) pueden venir de un serializer más reciente, por lo que la lectura
 * es tolerante: se aceptan relaciones anidadas, ids planos y variantes de
 * nombre.
 */

import { ESTADOS_GUIA } from "../api/inventarioService";
import { idRelacion } from "./relaciones";
import { fechaHora, nombreUsuario } from "./presentacion";

export const ETIQUETAS_ESTADO_GUIA = Object.freeze({
  BORRADOR: "Borrador",
  EN_TRANSITO: "En tránsito",
  RECIBIDA: "Recibida",
  RECHAZADA: "Rechazada",
});

export const ESTADOS_GUIA_OPCIONES = Object.freeze(
  ESTADOS_GUIA.map((estado) => ({
    valor: estado,
    etiqueta: ETIQUETAS_ESTADO_GUIA[estado] ?? estado,
  }))
);

/** Estilos del badge de estado (clases Tailwind del sistema). */
export const ESTILOS_ESTADO_GUIA = Object.freeze({
  BORRADOR: "bg-chip text-texto-secundario",
  EN_TRANSITO: "bg-info-fondo text-info",
  RECIBIDA: "bg-exito-fondo text-exito",
  RECHAZADA: "bg-peligro-fondo text-peligro",
});

/** Estilos del badge de estado de línea. */
export const ESTILOS_ESTADO_LINEA = Object.freeze({
  PENDIENTE: "bg-chip text-texto-secundario",
  DESPACHADA: "bg-info-fondo text-info",
  RECIBIDA: "bg-exito-fondo text-exito",
  DESVIADA: "bg-alerta-fondo text-alerta",
});

/** Estado de la guía (string seguro). */
export function estadoGuia(guia) {
  return String(guia?.estado ?? "");
}

/** Nombre visible del estado. */
export function nombreEstadoGuia(guia) {
  const nombre = guia?.estado_nombre ?? guia?.estado_display;
  if (nombre) return String(nombre);

  const estado = estadoGuia(guia);
  return ETIQUETAS_ESTADO_GUIA[estado] ?? estado ?? "—";
}

/** Código/número de la guía. */
export function codigoGuia(guia) {
  const codigo =
    guia?.codigo_guia ??
    guia?.numero_guia ??
    guia?.codigo ??
    guia?.tracking_code;

  if (codigo !== undefined && codigo !== null && String(codigo).trim() !== "") {
    return String(codigo).trim();
  }

  return guia?.id != null ? `Guía #${guia.id}` : "—";
}

/** Líneas activas de una guía. */
export function lineasActivas(guia) {
  const lineas = guia?.lineas;
  if (!Array.isArray(lineas)) return [];
  return lineas.filter((linea) => linea?.activo !== false);
}

/** Cantidad de líneas activas (tolera campos agregados del serializer). */
export function cantidadLineas(guia) {
  const lineas = guia?.lineas;
  if (Array.isArray(lineas)) return lineasActivas(guia).length;

  return (
    guia?.lineas_count ??
    guia?.cantidad_lineas ??
    guia?.num_lineas ??
    0
  );
}

/** Tipo de línea según el ítem transportado. */
export function tipoLinea(linea) {
  return idRelacion(linea, "variante") != null ? "PRODUCTO" : "MATERIAL";
}

/** Código y nombre visibles de una línea (lote o variante). */
export function itemLinea(linea) {
  const varianteId = idRelacion(linea, "variante");
  const loteId = idRelacion(linea, "lote");

  if (varianteId != null) {
    const variante =
      linea?.variante && typeof linea.variante === "object" ? linea.variante : null;

    const codigo =
      variante?.sku ?? linea?.variante_sku ?? `Variante ${varianteId}`;
    const nombre =
      variante?.producto?.nombre ??
      variante?.nombre ??
      linea?.producto_nombre ??
      "";

    return {
      tipo: "PRODUCTO",
      codigo: String(codigo ?? ""),
      nombre: String(nombre ?? ""),
    };
  }

  const lote = linea?.lote && typeof linea.lote === "object" ? linea.lote : null;
  const material =
    lote?.material && typeof lote.material === "object" ? lote.material : null;

  const codigo = lote?.numero_lote ?? linea?.lote_numero ?? (loteId != null ? `Lote ${loteId}` : "");
  const nombre =
    linea?.material_nombre ??
    (material ? [material.codigo, material.nombre].filter(Boolean).join(" ") : "");

  return {
    tipo: "MATERIAL",
    codigo: String(codigo ?? ""),
    nombre: String(nombre ?? ""),
  };
}

/** Etiqueta `código - nombre` de una línea. */
export function etiquetaLinea(linea) {
  const { codigo, nombre } = itemLinea(linea);
  if (codigo && nombre) return `${codigo} - ${nombre}`;
  return codigo || nombre || "—";
}

/** Unidad de medida visible de una línea. */
export function unidadLinea(linea) {
  const unidad = linea?.unidad_medida;

  if (unidad && typeof unidad === "object") {
    return unidad.nombre ?? unidad.codigo ?? "";
  }
  if (typeof unidad === "string" && unidad.trim() !== "") return unidad;

  return linea?.unidad_medida_nombre ?? linea?.unidad_medida_codigo ?? "";
}

/**
 * Cantidad recibida de una línea, si el serializer la expone.
 * Las líneas `RECIBIDA` sin campo explícito asumen la cantidad enviada.
 */
export function cantidadRecibidaLinea(linea) {
  const directa = linea?.cantidad_recibida ?? linea?.cantidad_recibida_acumulada;
  if (directa !== undefined && directa !== null && directa !== "") return directa;

  if (estadoLinea(linea) === "RECIBIDA") return linea?.cantidad ?? null;
  return null;
}

/** Estado de una línea. */
export function estadoLinea(linea) {
  return String(linea?.estado ?? "");
}

/** Observaciones de la guía (tolerante a alias del serializer). */
export function observacionesGuia(guia) {
  const valor =
    guia?.observaciones ?? guia?.notas ?? guia?.comentarios ?? guia?.descripcion;

  if (valor === undefined || valor === null) return "";
  return String(valor).trim();
}

/** Motivo de rechazo de la guía. */
export function motivoRechazoGuia(guia) {
  const valor =
    guia?.motivo_rechazo ?? guia?.motivo ?? guia?.observacion_rechazo;

  if (valor === undefined || valor === null) return "";
  return String(valor).trim();
}

/** Fecha de creación formateada. */
export function fechaCreacionGuia(guia) {
  return fechaHora(guia?.creado_en ?? guia?.fecha_creacion ?? guia?.fecha);
}

/** Fecha de última actualización formateada. */
export function fechaActualizacionGuia(guia) {
  return fechaHora(guia?.actualizado_en ?? guia?.fecha_actualizacion);
}

/** Fecha de despacho, si el serializer la expone. */
export function fechaDespachoGuia(guia) {
  return fechaHora(guia?.fecha_despacho ?? guia?.despachado_en);
}

/** Fecha de recepción, si el serializer la expone. */
export function fechaRecepcionGuia(guia) {
  return fechaHora(guia?.fecha_recepcion ?? guia?.recibido_en);
}

/** Usuario responsable de la guía. */
export function usuarioGuia(guia) {
  return nombreUsuario(guia);
}

/** True si la guía admite edición (solo BORRADOR). */
export function guiaEditable(guia) {
  return estadoGuia(guia) === "BORRADOR";
}

/** True si la guía admite despacho (solo BORRADOR). */
export function guiaDespachable(guia) {
  return estadoGuia(guia) === "BORRADOR";
}

/** True si la guía admite recepción (solo EN_TRANSITO). */
export function guiaRecibible(guia) {
  return estadoGuia(guia) === "EN_TRANSITO";
}

/** True si la guía admite rechazo (solo EN_TRANSITO en esta UI). */
export function guiaRechazable(guia) {
  return estadoGuia(guia) === "EN_TRANSITO";
}

/** Id de unidad de medida de un lote (relación anidada o campo plano). */
export function unidadDeLote(lote) {
  return (
    idRelacion(lote, "unidad_medida") ??
    idRelacion(lote?.material, "unidad_medida") ??
    lote?.material_unidad_medida ??
    lote?.unidad_medida_id ??
    null
  );
}

/** Id de unidad de medida de una variante (relación anidada o campo plano). */
export function unidadDeVariante(variante) {
  return (
    idRelacion(variante, "unidad_medida") ??
    idRelacion(variante?.producto, "unidad_medida") ??
    variante?.producto_unidad_medida ??
    variante?.unidad_medida_id ??
    null
  );
}

/** Etiqueta de un lote para los selects del constructor de líneas. */
export function etiquetaLoteOpcion(lote) {
  const numero = lote?.numero_lote ?? (lote?.id != null ? `Lote ${lote.id}` : "");
  const material =
    lote?.material && typeof lote.material === "object"
      ? [lote.material.codigo, lote.material.nombre].filter(Boolean).join(" ")
      : lote?.material_nombre ?? "";

  return [numero, material].filter(Boolean).join(" · ") || "Lote";
}

/** Etiqueta de una variante para los selects del constructor de líneas. */
export function etiquetaVarianteOpcion(variante) {
  const sku = variante?.sku ?? (variante?.id != null ? `Variante ${variante.id}` : "");
  const producto =
    variante?.producto?.nombre ?? variante?.producto_nombre ?? variante?.nombre ?? "";
  const talla = variante?.talla?.nombre ?? variante?.talla_nombre ?? "";
  const color = variante?.color?.nombre ?? variante?.color_nombre ?? "";

  const detalle = [producto, talla, color].filter(Boolean).join(" · ");
  return [sku, detalle].filter(Boolean).join(" — ") || "Variante";
}
