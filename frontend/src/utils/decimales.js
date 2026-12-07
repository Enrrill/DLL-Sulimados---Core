/**
 * decimales.js — Aritmética segura con decimales en formato string.
 *
 * DRF envía los `DecimalField` como texto ("12.5000", "45.00"). Convertirlos
 * a `Number` para sumar montos introduce errores de coma flotante, así que
 * la UI conserva el string y estas utilidades operan con enteros escalados
 * (`BigInt`) para totalizar sin perder precisión.
 *
 * No se debe usar `Number()` para cálculos monetarios.
 */

/** Convierte un decimal string a un entero escalado (p. ej. "1.25", 2 -> 125n). */
function escalar(valor, decimales) {
  const texto = String(valor ?? "0").trim().replace(",", ".");
  if (!/^[+-]?\d*(?:\.\d*)?$/.test(texto) || !/\d/.test(texto)) return 0n;

  const negativo = texto.startsWith("-");
  const sinSigno = texto.replace(/^[+-]/, "");
  const [entera = "0", fraccion = ""] = sinSigno.split(".");
  const factor = 10n ** BigInt(decimales);

  let escalado = BigInt(entera || "0") * factor;
  const relleno = (fraccion + "0".repeat(decimales)).slice(0, decimales);
  escalado += BigInt(relleno || "0");

  // Redondeo half-up del primer dígito descartado.
  const resto = fraccion.slice(decimales);
  if (resto && Number(resto[0]) >= 5) escalado += 1n;

  return negativo ? -escalado : escalado;
}

/** Da formato a un entero escalado como decimal string. */
function formatearEscalado(valor, decimales) {
  const factor = 10n ** BigInt(decimales);
  const negativo = valor < 0n;
  const absoluto = negativo ? -valor : valor;
  const entero = absoluto / factor;
  const fraccion = absoluto % factor;
  const sufijo =
    decimales > 0 ? `.${fraccion.toString().padStart(decimales, "0")}` : "";

  return `${negativo ? "-" : ""}${entero}${sufijo}`;
}

/** True si el valor es un decimal representado como string. */
export function esDecimalString(valor) {
  return typeof valor === "string" && /^[+-]?\d+(?:\.\d+)?$/.test(valor.trim());
}

/**
 * Redondea un decimal (string o number) y lo devuelve como string.
 * @param {string|number} valor
 * @param {number} [decimales=2]
 * @returns {string}
 */
export function redondearDecimal(valor, decimales = 2) {
  return formatearEscalado(escalar(valor, decimales), decimales);
}

/**
 * Suma una lista de decimales sin pasar por coma flotante.
 * @param {(string|number)[]} valores
 * @param {number} [decimales=2]
 * @returns {string}
 */
export function sumarDecimales(valores = [], decimales = 2) {
  const total = valores.reduce((acumulado, valor) => acumulado + escalar(valor, decimales), 0n);
  return formatearEscalado(total, decimales);
}

/**
 * Suma cantidades de stock (4 decimales, como `inventory.Stock`).
 * @param {(string|number)[]} valores
 * @returns {string}
 */
export function sumarCantidades(valores = []) {
  return sumarDecimales(valores, 4);
}

/**
 * Resta dos decimales con enteros escalados (sin coma flotante).
 * @param {string|number} valor
 * @param {string|number} sustraendo
 * @param {number} [decimales=4]
 * @returns {string}
 */
export function restarDecimales(valor, sustraendo, decimales = 4) {
  const total = escalar(valor, decimales) - escalar(sustraendo, decimales);
  return formatearEscalado(total, decimales);
}

/**
 * Compara dos decimales como strings.
 * @returns {-1|0|1} negativo si `a < b`, 0 si son iguales, 1 si `a > b`.
 */
export function compararDecimales(a, b, decimales = 4) {
  const izquierda = escalar(a, decimales);
  const derecha = escalar(b, decimales);

  if (izquierda === derecha) return 0;
  return izquierda > derecha ? 1 : -1;
}

/**
 * Formatea un decimal como string con separadores de miles (`es-VE`).
 * No usa `Number()`: conserva la precisión del entero escalado.
 *
 * @param {string|number} valor
 * @param {number} [decimales=4]
 * @param {{ fijo?: boolean }} [opciones] — `fijo` conserva todos los decimales.
 * @returns {string}
 */
export function formatearDecimal(valor, decimales = 4, { fijo = false } = {}) {
  const texto = formatearEscalado(escalar(valor, decimales), decimales);
  const negativo = texto.startsWith("-");
  const sinSigno = negativo ? texto.slice(1) : texto;
  const [entera = "0", fraccion = ""] = sinSigno.split(".");

  const agrupada = entera.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const fraccionFinal = fijo ? fraccion : fraccion.replace(/0+$/, "");
  const cuerpo = fraccionFinal ? `${agrupada},${fraccionFinal}` : agrupada;

  return `${negativo ? "-" : ""}${cuerpo}`;
}

/** Formatea una cantidad de stock; `—` cuando el valor no viene. */
export function formatearCantidad(valor, decimales = 4) {
  if (valor === null || valor === undefined || valor === "") return "—";
  return formatearDecimal(valor, decimales);
}

/** Formatea un monto monetario con 2 decimales fijos; `—` si no viene. */
export function formatearMonto(valor, decimales = 2) {
  if (valor === null || valor === undefined || valor === "") return "—";
  return formatearDecimal(valor, decimales, { fijo: true });
}
