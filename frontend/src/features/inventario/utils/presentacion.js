/**
 * presentacion.js — Helpers de lectura para las vistas de control del
 * inventario (niveles mínimos, alertas, movimientos, consolidado y
 * valorización).
 *
 * La API puede devolver relaciones anidadas o campos planos (`material_codigo`,
 * `local_nombre`, `item_codigo`…). Estos helpers toleran ambas formas sin
 * asumir un único contrato y nunca convierten montos a `Number`.
 */

import { etiquetaLocal, normalizarLocal } from "../../../services/locales";
import { formatearCantidad, formatearMonto } from "../../../utils/decimales";

/** Primer valor no vacío convertido a string. */
function primerTexto(...valores) {
  for (const valor of valores) {
    if (valor === undefined || valor === null) continue;
    const texto = String(valor).trim();
    if (texto !== "") return texto;
  }
  return "";
}

/** Texto visible con respaldo `—`. */
export function texto(valor, defecto = "—") {
  return primerTexto(valor) || defecto;
}

/** Fecha ISO recortada al día (`YYYY-MM-DD`). */
export function fecha(valor) {
  return valor ? String(valor).slice(0, 10) : "—";
}

/** Fecha y hora legibles (o el texto original si no es una fecha válida). */
export function fechaHora(valor) {
  if (!valor) return "—";

  const fechaDate = new Date(valor);
  if (Number.isNaN(fechaDate.getTime())) return String(valor);

  return fechaDate.toLocaleString("es-VE", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

/** Cantidad decimal visible, sin pasar por coma flotante. */
export function cantidad(valor, decimales = 4) {
  return formatearCantidad(valor, decimales);
}

/** Monto decimal visible con 2 decimales fijos. */
export function monto(valor) {
  return formatearMonto(valor, 2);
}

/** Código del ítem (material, producto o variante) de una fila. */
export function codigoItem(registro) {
  const item = registro?.item && typeof registro.item === "object" ? registro.item : null;

  return primerTexto(
    registro?.item_codigo,
    registro?.material_codigo,
    registro?.producto_codigo,
    registro?.variante_sku,
    registro?.codigo,
    item?.codigo,
    item?.sku,
    registro?.material?.codigo,
    registro?.producto?.codigo,
    registro?.variante?.sku,
    registro?.variante?.producto?.codigo
  );
}

/** Nombre del ítem (material, producto o variante) de una fila. */
export function nombreItem(registro) {
  const item = registro?.item && typeof registro.item === "object" ? registro.item : null;

  return primerTexto(
    registro?.item_nombre,
    registro?.material_nombre,
    registro?.producto_nombre,
    registro?.variante_nombre,
    item?.nombre,
    registro?.material?.nombre,
    registro?.producto?.nombre,
    registro?.variante?.producto?.nombre,
    typeof registro?.material === "string" ? registro.material : null,
    typeof registro?.item === "string" ? registro.item : null
  );
}

/** Tipo de ítem (`MATERIAL` / `PRODUCTO`) inferido cuando no viene explícito. */
export function tipoItem(registro) {
  const explicito = primerTexto(registro?.tipo_item);
  if (explicito) return explicito;

  if (registro?.variante || registro?.variante_sku) return "PRODUCTO";
  if (registro?.material || registro?.material_codigo) return "MATERIAL";
  return "";
}

/**
 * Etiqueta del ítem para tablas. Si no hay ítem (movimientos históricos)
 * devuelve `"Sin ítem (histórico)"`.
 */
export function etiquetaItem(registro, { historico = false } = {}) {
  const codigo = codigoItem(registro);
  const nombre = nombreItem(registro);

  if (!codigo && !nombre) return historico ? "Sin ítem (histórico)" : "—";
  if (codigo && nombre) return `${codigo} - ${nombre}`;
  return codigo || nombre;
}

/**
 * Etiqueta de un local dentro de una fila.
 *
 * @param {object} registro
 * @param {string} [campo="local"]
 * @param {{ global?: string }} [opciones] — texto cuando el campo es `null`.
 */
export function etiquetaLocalRegistro(registro, campo = "local", { global = "—" } = {}) {
  const valor = registro?.[campo];

  if (valor === null) return global;
  if (valor === undefined) {
    const id = registro?.[`${campo}_id`];
    const codigo = registro?.[`${campo}_codigo`];
    const nombre = registro?.[`${campo}_nombre`];
    if (id == null && !codigo && !nombre) return "—";
  }

  const local = normalizarLocal(valor, {
    id: registro?.[`${campo}_id`],
    codigo: registro?.[`${campo}_codigo`],
    nombre: registro?.[`${campo}_nombre`],
  });

  return local ? etiquetaLocal(local) : "—";
}

/** Locales involucrados en un movimiento (`origen → destino` o local único). */
export function localesInvolucrados(registro) {
  const origen = etiquetaLocalRegistro(registro, "local_origen");
  const destino = etiquetaLocalRegistro(registro, "local_destino");

  if (origen !== "—" && destino !== "—") return `${origen} → ${destino}`;

  const local = etiquetaLocalRegistro(registro, "local");
  if (local !== "—") return local;

  return origen !== "—" ? origen : destino;
}

/** Número/identificador del lote de una fila. */
export function numeroLote(registro) {
  const lote = registro?.lote;
  const directo = primerTexto(
    registro?.lote_numero,
    registro?.numero_lote,
    lote && typeof lote === "object" ? lote.numero_lote : null
  );

  if (directo) return directo;
  if (typeof lote === "number" || typeof lote === "string") return `#${lote}`;
  return "—";
}

/** Tipo de movimiento (campo `tipo` o `tipo_movimiento`). */
export function tipoMovimiento(registro) {
  return primerTexto(registro?.tipo, registro?.tipo_movimiento);
}

/** Fecha base de un movimiento. */
export function fechaMovimiento(registro) {
  return registro?.creado_en ?? registro?.fecha_movimiento ?? registro?.fecha;
}

/** Usuario responsable de una fila (relación anidada o campo plano). */
export function nombreUsuario(registro) {
  const usuario =
    registro?.usuario ??
    registro?.usuario_info ??
    registro?.creado_por ??
    registro?.usuario_responsable;

  if (usuario && typeof usuario === "object") {
    const nombreCompleto = [usuario.nombre, usuario.apellido]
      .filter(Boolean)
      .join(" ");

    return (
      primerTexto(
        nombreCompleto,
        usuario.nombre_usuario,
        usuario.correo,
        usuario.id != null ? `Usuario ${usuario.id}` : ""
      ) || "—"
    );
  }

  return (
    primerTexto(
      usuario,
      registro?.usuario_nombre,
      registro?.creado_por_nombre,
      registro?.usuario_responsable_nombre
    ) || "—"
  );
}

/** Moneda de una fila de valorización. */
export function monedaDe(registro, defecto = "USD") {
  return (primerTexto(registro?.moneda, defecto) || defecto).toUpperCase();
}
