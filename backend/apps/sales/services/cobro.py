"""Servicios de cobros multi-moneda y saldo de pedidos (RF-42).

Dominio de Luis: registro y anulación de cobros en USD o VES con
``core.TasaCambio`` y cálculo del saldo pendiente por pedido.
"""

from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.utils import timezone

from backend.apps.core.models import TasaCambio
from backend.apps.sales.choices import EstadoPedido, MetodoCobro, Moneda
from backend.apps.sales.models import Cobro
from backend.apps.sales.permissions import (
    acceso_local_permitido,
    locales_operables,
)

# Medio centavo: absorbe el redondeo a dos decimales de los cobros en Bs.
# sin admitir un sobrepago real de un centavo.
TOLERANCIA = Decimal("0.005")
DOS_DECIMALES = Decimal("0.01")


def _dos_decimales(valor):
    """Redondea un importe a dos decimales con convención financiera.

    Recibe:
        valor: ``Decimal`` a redondear.

    Retorna:
        El valor redondeado a dos decimales (half-up).
    """
    return valor.quantize(DOS_DECIMALES, rounding=ROUND_HALF_UP)


def _a_decimal(valor, campo):
    """Convierte un valor a ``Decimal`` con un mensaje de error claro.

    Recibe:
        valor: Número, cadena o ``Decimal`` a convertir.
        campo: Nombre del campo para el mensaje de validación.

    Retorna:
        El valor convertido a ``Decimal``.

    Lanza:
        ValueError si el valor no es numérico.
    """
    try:
        return Decimal(str(valor))
    except (InvalidOperation, TypeError, ValueError) as exc:
        raise ValueError(f"{campo} debe ser un valor numérico.") from exc


def _validar_alcance(usuario, local, *, accion="operar"):
    """Valida el alcance multi-local del usuario sobre un local (RF-16).

    Recibe:
        usuario: Usuario autenticado o ``None`` en llamadas internas.
        local: ``Local`` sobre el que se opera (o ``None``).
        accion: Texto descriptivo para el mensaje de error.

    Lanza:
        PermissionDenied si el usuario no puede operar ese local.
    """
    if usuario is not None and not acceso_local_permitido(usuario, local):
        raise PermissionDenied(f"Sin acceso al local {local.codigo} para {accion}.")


def listar_cobros(
    usuario,
    *,
    pedido_venta=None,
    local=None,
    moneda=None,
    metodo=None,
    fecha_desde=None,
    fecha_hasta=None,
):
    """Lista cobros activos visibles según alcance multi-local del usuario.

    Recibe:
        usuario: Usuario autenticado.
        pedido_venta: Instancia o identificador de ``PedidoVenta`` opcional.
        local: Instancia ``Local`` opcional (validada con el alcance).
        moneda: ``"USD"`` o ``"VES"`` opcional.
        metodo: Valor de ``MetodoCobro`` opcional.
        fecha_desde: Fecha inicial inclusive.
        fecha_hasta: Fecha final inclusive.

    Retorna:
        QuerySet de ``Cobro`` activo ordenado por ``-fecha``.

    Lanza:
        PermissionDenied si no opera el local pedido.
        ValueError si la moneda o el método no están admitidos.
    """
    queryset = (
        Cobro.objects.filter(
            activo=True,
            pedido_venta__local__in=locales_operables(usuario),
        )
        .select_related("pedido_venta", "pedido_venta__local", "tasa_aplicada")
        .order_by("-fecha", "-id")
    )

    if pedido_venta is not None:
        queryset = queryset.filter(pedido_venta=pedido_venta)

    if local is not None:
        _validar_alcance(usuario, local, accion="consultar cobros")
        queryset = queryset.filter(pedido_venta__local=local)

    if moneda is not None:
        if moneda not in Moneda.values:
            raise ValueError(
                f"Moneda no admitida: {moneda}. " f"Use una de {tuple(Moneda.values)}."
            )
        queryset = queryset.filter(moneda=moneda)

    if metodo is not None:
        if metodo not in MetodoCobro.values:
            raise ValueError(
                f"Método no admitido: {metodo}. "
                f"Use uno de {tuple(MetodoCobro.values)}."
            )
        queryset = queryset.filter(metodo=metodo)

    if fecha_desde:
        queryset = queryset.filter(fecha__date__gte=fecha_desde)
    if fecha_hasta:
        queryset = queryset.filter(fecha__date__lte=fecha_hasta)

    return queryset


@transaction.atomic
def registrar_cobro(
    pedido,
    *,
    monto,
    moneda,
    metodo,
    referencia="",
    tasa_aplicada=None,
    usuario=None,
):
    """Registra un cobro (parcial o total) en USD o VES sobre un pedido.

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        monto: Monto positivo en la moneda indicada.
        moneda: ``"USD"`` o ``"VES"``.
        metodo: Valor de ``MetodoCobro``.
        referencia: Referencia bancaria o nota del pago.
        tasa_aplicada: Instancia ``core.TasaCambio``; obligatoria en ``VES``
            y, si se omite, se resuelve con ``TasaCambio.obtener_vigente()``.
        usuario: Usuario autenticado o ``None`` en llamadas internas.

    Retorna:
        Instancia ``Cobro`` creada.

    Lanza:
        PermissionDenied si el usuario no opera el local del pedido.
        ValueError si la moneda o el método no están admitidos, el pedido
            está anulado, el monto no es positivo, falta la tasa en Bs. o
            el cobro excede el saldo pendiente.
    """
    _validar_alcance(usuario, pedido.local, accion="registrar cobros")

    if moneda not in Moneda.values:
        raise ValueError(
            f"Moneda no admitida: {moneda}. Use una de {tuple(Moneda.values)}."
        )
    if metodo not in MetodoCobro.values:
        raise ValueError(
            f"Método no admitido: {metodo}. " f"Use uno de {tuple(MetodoCobro.values)}."
        )

    if pedido.estado == EstadoPedido.ANULADO:
        raise ValueError("No se pueden registrar cobros sobre un pedido anulado.")

    monto = _a_decimal(monto, "El monto del cobro")
    if monto <= 0:
        raise ValueError("El monto del cobro debe ser mayor que cero.")

    if moneda == Moneda.VES:
        tasa_aplicada = tasa_aplicada or TasaCambio.obtener_vigente()
        if tasa_aplicada is None:
            raise ValueError(
                "No hay tasa de cambio vigente; registre una tasa antes "
                "de cobrar en Bs."
            )
        if not tasa_aplicada.dolares_a_bs:
            raise ValueError("La tasa de cambio registrada no es válida.")
        # Cada cobro se liquida con la tasa con la que se registra, no con
        # la de cobros anteriores: el tipo de cambio puede haber variado.
        equivalente_usd = monto / tasa_aplicada.dolares_a_bs
    else:
        equivalente_usd = monto

    saldo = saldo_pedido(pedido)["saldo_pendiente_usd"]
    if equivalente_usd > saldo + TOLERANCIA:
        raise ValueError(
            f"El cobro excede el saldo pendiente del pedido " f"(saldo: {saldo} USD)."
        )

    return Cobro.objects.create(
        pedido_venta=pedido,
        monto=monto,
        moneda=moneda,
        metodo=metodo,
        referencia=(referencia or "").strip(),
        tasa_aplicada=tasa_aplicada,
    )


def anular_cobro(cobro, *, usuario=None):
    """Anula lógicamente un cobro (``activo=False`` y ``anulado_en``).

    El saldo pendiente del pedido se restaura solo: ``saldo_pedido``
    solo suma los cobros con ``activo=True``.

    Recibe:
        cobro: Instancia ``Cobro`` activo.
        usuario: Usuario autenticado o ``None`` en llamadas internas.

    Retorna:
        Instancia ``Cobro`` anulada.

    Lanza:
        PermissionDenied si el usuario no opera el local del pedido.
        ValueError si el cobro ya estaba anulado.
    """
    _validar_alcance(usuario, cobro.pedido_venta.local, accion="anular cobros")

    if not cobro.activo:
        raise ValueError("El cobro ya estaba anulado.")

    cobro.activo = False
    cobro.anulado_en = timezone.now()
    cobro.save(update_fields=["activo", "anulado_en", "actualizado_en"])
    return cobro


def saldo_pedido(pedido):
    """Calcula el resumen financiero en USD de un pedido de venta.

    Recibe:
        pedido: Instancia ``PedidoVenta``.

    Retorna:
        Diccionario con ``total_usd``, ``pagado_usd`` y
        ``saldo_pendiente_usd`` (``Decimal`` con dos decimales).

    Nota:
        Esta función nunca lanza excepciones: ``services/factura.py`` la
        invoca durante la emisión de facturas, donde un fallo inesperado
        impediría facturar.
    """
    total_usd = _a_usd(pedido.total, pedido.moneda, pedido)
    pagado_usd = _pagado_en_usd(pedido)

    return {
        "total_usd": _dos_decimales(total_usd),
        "pagado_usd": _dos_decimales(pagado_usd),
        "saldo_pendiente_usd": _dos_decimales(total_usd - pagado_usd),
    }


def _pagado_en_usd(pedido):
    """Suma los cobros activos del pedido convertidos a USD.

    Los ``USD`` se suman directo; los ``VES`` se dividen entre la tasa
    registrada en el propio cobro, que el constraint
    ``sales_cobro_tasa_bs_ck`` garantiza no nula. Un cobro en ``VES``
    sin tasa se omite en lugar de lanzar un error.
    """
    total = Decimal("0")
    cobros = pedido.cobros.filter(activo=True).select_related("tasa_aplicada")

    for cobro in cobros:
        if cobro.moneda == Moneda.VES:
            tasa = getattr(cobro.tasa_aplicada, "dolares_a_bs", None)
            if tasa:
                total += cobro.monto / tasa
        else:
            total += cobro.monto

    return total


def _a_usd(monto, moneda, pedido=None):
    """Convierte un monto a USD sin arriesgar excepciones.

    - ``USD``: se devuelve tal cual.
    - ``VES``: se convierte con la tasa del propio pedido y, en su
      ausencia, con la tasa vigente. Si no hay ninguna tasa disponible
      se devuelve el monto sin convertir.

    Recibe:
        monto: Importe a convertir.
        moneda: ``"USD"`` o ``"VES"``.
        pedido: Instancia ``PedidoVenta`` opcional.

    Retorna:
        El monto en ``Decimal`` expresado en USD.
    """
    if moneda != Moneda.VES:
        return monto

    tasa = _tasa_del_pedido(pedido) or _tasa_vigente_segura()
    if not tasa:
        return monto
    return monto / tasa


def _tasa_del_pedido(pedido):
    """Tasa del cobro en VES más reciente del propio pedido, o ``None``."""
    if pedido is None:
        return None

    cobro = (
        pedido.cobros.filter(activo=True, moneda=Moneda.VES)
        .select_related("tasa_aplicada")
        .order_by("-fecha", "-id")
        .first()
    )
    if cobro is None or cobro.tasa_aplicada is None:
        return None
    return cobro.tasa_aplicada.dolares_a_bs


def _tasa_vigente_segura():
    """Tasa vigente o ``None`` si no hay ninguna registrada."""
    try:
        tasa = TasaCambio.obtener_vigente()
    except Exception:  # pragma: no cover - red de seguridad
        return None
    return getattr(tasa, "dolares_a_bs", None)
