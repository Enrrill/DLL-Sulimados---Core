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
