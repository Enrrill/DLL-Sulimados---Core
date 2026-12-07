/**
 * @typedef {'cotizado'|'confirmado'|'en_produccion'|'listo'|'entregado'|'facturado'|'anulado'} OrderStatus
 */

/**
 * @typedef {'USD'|'BS'} CurrencyCode
 */

/**
 * @typedef {'contado'|'abono'} PaymentType
 */

/**
 * @typedef {Object} OrderLineInput
 * @property {string} [producto_nombre] - Nombre o descripcion del producto o servicio.
 * @property {string} [medida_talla] - Talla o medida del articulo.
 * @property {number|string} [cantidad] - Cantidad solicitada.
 * @property {number|string} [precio_unitario] - Precio unitario en la moneda del pedido.
 * @property {number|null} [subtotal] - Subtotal calculado por el servidor.
 */

/**
 * @typedef {Object} OrderLinePayload
 * @property {string} producto_nombre - Nombre o descripcion del producto o servicio.
 * @property {string} medida_talla - Talla o medida del articulo.
 * @property {number} cantidad - Cantidad solicitada.
 * @property {number} precio_unitario - Precio unitario en la moneda del pedido.
 */

/**
 * @typedef {Object} OrderInput
 * @property {string|number|null} [id] - Identificador del pedido.
 * @property {string} [codigo_pedido] - Codigo identificador del pedido.
 * @property {string} [cliente_nombre] - Nombre o razon social del cliente.
 * @property {string} [cliente_documento] - Cedula o RIF del cliente.
 * @property {string} [cliente_telefono] - Telefono de contacto del cliente.
 * @property {CurrencyCode} [moneda] - Moneda del pedido (USD o BS).
 * @property {PaymentType} [tipo_cobro] - Tipo de cobro del pedido.
 * @property {number|string} [adelanto] - Monto adelantado por el cliente.
 * @property {number|null} [monto_total] - Monto total calculado por el servidor.
 * @property {number|null} [saldo_pendiente] - Saldo pendiente calculado por el servidor.
 * @property {OrderStatus} [estado] - Estado oficial actual del pedido.
 * @property {string} [motivo_anulacion] - Motivo obligatorio cuando el estado es anulado.
 * @property {string} [fecha_entrega] - Fecha estimada de entrega.
 * @property {string} [observaciones] - Observaciones generales del pedido.
 * @property {boolean} [is_active] - Estado activo del registro.
 * @property {Array<OrderLineInput|LineaPedido>} [lineas_pedido] - Lineas de producto o servicio.
 */

/**
 * Representa una linea individual de producto o servicio dentro de un pedido de venta.
 */
export class LineaPedido {
  /**
   * Inicializa una instancia de LineaPedido.
   * @param {OrderLineInput} [data={}] - Datos iniciales de la linea.
   */
  constructor(data = {}) {
    this.producto_nombre = data.producto_nombre ?? '';
    this.medida_talla = data.medida_talla ?? 'Unica';
    this.cantidad = Number(data.cantidad ?? 1);
    this.precio_unitario = Number(data.precio_unitario ?? 0);
    this.subtotal = data.subtotal ?? null;
  }

  /**
   * Valida los campos de la linea de pedido y devuelve errores por campo.
   * @returns {Record<string, string>} Diccionario de errores detectados.
   */
  validate() {
    const errors = {};

    if (!String(this.producto_nombre).trim()) {
      errors.producto_nombre = 'Debe indicar el producto o servicio.';
    }

    if (!String(this.medida_talla).trim()) {
      errors.medida_talla = 'Debe indicar la medida o talla.';
    }

    if (!Number.isFinite(this.cantidad) || this.cantidad <= 0) {
      errors.cantidad = 'La cantidad debe ser mayor que 0.';
    }

    if (!Number.isFinite(this.precio_unitario) || this.precio_unitario <= 0) {
      errors.precio_unitario = 'El precio unitario debe ser mayor que 0.';
    }

    return errors;
  }

  /**
   * Convierte la linea a un objeto plano en formato snake_case.
   * @returns {OrderLinePayload} Datos serializados de la linea.
   */
  toPayload() {
    return {
      producto_nombre: String(this.producto_nombre).trim(),
      medida_talla: String(this.medida_talla).trim(),
      cantidad: Number(this.cantidad),
      precio_unitario: Number(this.precio_unitario),
    };
  }
}

/**
 * Modela un pedido de venta con sus reglas de negocio y validaciones.
 */
export class PedidoVenta {
  /** @type {Array<OrderStatus>} */
  static OFFICIAL_STATUSES = [
    'cotizado',
    'confirmado',
    'en_produccion',
    'listo',
    'entregado',
    'facturado',
    'anulado',
  ];

  /** @type {Array<CurrencyCode>} */
  static VALID_CURRENCIES = ['USD', 'BS'];

  /** @type {Array<PaymentType>} */
  static VALID_PAYMENT_TYPES = ['contado', 'abono'];

  /**
   * Inicializa una instancia de PedidoVenta.
   * @param {OrderInput} [data={}] - Datos iniciales del pedido.
   */
  constructor(data = {}) {
    this.id = data.id ?? null;
    this.codigo_pedido = data.codigo_pedido ?? `PED-${Date.now().toString().slice(-5)}`;
    this.cliente_nombre = data.cliente_nombre ?? '';
    this.cliente_documento = data.cliente_documento ?? '';
    this.cliente_telefono = data.cliente_telefono ?? '';
    this.moneda = PedidoVenta.VALID_CURRENCIES.includes(data.moneda) ? data.moneda : 'USD';
    this.tipo_cobro = PedidoVenta.VALID_PAYMENT_TYPES.includes(data.tipo_cobro)
      ? data.tipo_cobro
      : 'abono';
    this.adelanto = Number(data.adelanto ?? 0);
    this.monto_total = data.monto_total ?? null;
    this.saldo_pendiente = data.saldo_pendiente ?? null;
    this.estado = PedidoVenta.OFFICIAL_STATUSES.includes(data.estado)
      ? data.estado
      : 'cotizado';
    this.motivo_anulacion = data.motivo_anulacion ?? '';
    this.fecha_entrega = data.fecha_entrega ?? '';
    this.observaciones = data.observaciones ?? '';
    this.is_active = data.is_active !== undefined ? Boolean(data.is_active) : true;

    const rawLines = Array.isArray(data.lineas_pedido) && data.lineas_pedido.length > 0
      ? data.lineas_pedido
      : [new LineaPedido()];

    this.lineas_pedido = rawLines.map((item) =>
      item instanceof LineaPedido ? item : new LineaPedido(item)
    );
  }

  /**
   * Valida todos los campos requeridos y reglas de negocio del pedido.
   * @returns {{ isValid: boolean, errors: Record<string, any> }} Resultado de la validacion.
   */
  validate() {
    const errors = {};

    if (String(this.cliente_nombre).trim().length < 3) {
      errors.cliente_nombre = 'Ingrese el nombre del cliente (minimo 3 caracteres).';
    }

    if (!String(this.cliente_documento).trim()) {
      errors.cliente_documento = 'Ingrese la cedula o RIF del cliente.';
    }

    if (!String(this.fecha_entrega).trim()) {
      errors.fecha_entrega = 'Seleccione una fecha de entrega.';
    }

    if (!PedidoVenta.VALID_CURRENCIES.includes(this.moneda)) {
      errors.moneda = 'La moneda debe ser USD o BS.';
    }

    if (!PedidoVenta.VALID_PAYMENT_TYPES.includes(this.tipo_cobro)) {
      errors.tipo_cobro = 'Seleccione un tipo de cobro valido.';
    }

    if (!Number.isFinite(this.adelanto) || this.adelanto < 0) {
      errors.adelanto = 'El adelanto no puede ser negativo.';
    }

    if (this.estado === 'anulado' && !String(this.motivo_anulacion).trim()) {
      errors.motivo_anulacion = 'Debe indicar el motivo de anulacion.';
    }

    const lineErrors = this.lineas_pedido.map((line) => line.validate());
    const hasLineErrors = lineErrors.some((err) => Object.keys(err).length > 0);
    if (hasLineErrors) {
      errors.lineas_pedido = lineErrors;
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors,
    };
  }

  /**
   * Genera el payload listo para guardar o enviar al servicio.
   * @returns {Object} Objeto plano con campos en snake_case sin tildes ni enes.
   */
  toPayload() {
    return {
      id: this.id,
      codigo_pedido: String(this.codigo_pedido).trim(),
      cliente_nombre: String(this.cliente_nombre).trim(),
      cliente_documento: String(this.cliente_documento).trim(),
      cliente_telefono: String(this.cliente_telefono).trim(),
      moneda: this.moneda,
      tipo_cobro: this.tipo_cobro,
      adelanto: Number(this.adelanto),
      estado: this.estado,
      motivo_anulacion: this.estado === 'anulado' ? String(this.motivo_anulacion).trim() : '',
      fecha_entrega: String(this.fecha_entrega).trim(),
      observaciones: String(this.observaciones).trim(),
      is_active: Boolean(this.is_active),
      lineas_pedido: this.lineas_pedido.map((line) => line.toPayload()),
    };
  }
}