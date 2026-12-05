"""Núcleo de movimientos y saldos de stock (dominio compartido).

Único punto de escritura sobre ``inventario.stock``: los demás dominios
(lote, transferencia, valorización) operan el saldo exclusivamente vía
estas funciones, nunca con ``Stock.save()`` directo.
"""

from decimal import Decimal

from django.db import transaction

from backend.apps.inventory.choices import TipoMovimiento
from backend.apps.inventory.models import MovimientoStock, Stock


def _validar_cantidad(cantidad):
    """Convierte a Decimal y exige un valor estrictamente positivo."""
    cantidad = Decimal(str(cantidad))
    if cantidad <= 0:
        raise ValueError("La cantidad debe ser un valor positivo.")
    return cantidad


def _obtener_o_crear_stock(local, *, material=None, variante=None):
    """Obtiene (o crea en cero) el Stock de un local para un ítem.

    Recibe:
        local: local sobre el que recae el saldo.
        material o variante: exactamente uno de los dos (XOR, RF-16).

    Retorna:
        El registro ``Stock`` correspondiente.
    """
    if (material is None) == (variante is None):
        raise ValueError("Defina exactamente uno: material o variante.")
    campo, valor = (
        ("material", material) if material is not None
        else ("variante", variante)
    )
    stock, _ = Stock.objects.select_for_update().get_or_create(
        local=local, **{campo: valor}
    )
    return stock


def registrar_movimiento(
    tipo, local, cantidad, referencia="", usuario=None, *,
    material=None, variante=None,
):
    """Crea el registro de movimiento de stock de un local.

    Recibe:
        tipo: ``ENTRADA``, ``SALIDA`` o ``TRANSFERENCIA``.
        local: local donde ocurre el movimiento.
        cantidad: cantidad positiva movida.
        referencia: documento u operación que originó el movimiento.
        usuario: reservado para la bitácora (Hito 2).
        material o variante: ítem movido; ambos nulos en movimientos
            históricos previos a la migración de trazabilidad.

    Retorna:
        El ``MovimientoStock`` creado.
    """
    if tipo not in TipoMovimiento.values:
        raise ValueError(f"Tipo de movimiento no admitido: {tipo}")
    cantidad = _validar_cantidad(cantidad)
    return MovimientoStock.objects.create(
        tipo=tipo,
        local=local,
        material=material,
        variante=variante,
        cantidad=cantidad,
        referencia=referencia,
    )


@transaction.atomic
def entrada_a_stock(
    local, cantidad, *, material=None, variante=None,
    referencia="", usuario=None, costo_unitario=None, moneda="USD",
):
    """Suma cantidad al saldo de un ítem en un local y registra ENTRADA.

    Recibe:
        local: local de destino de la entrada.
        cantidad: cantidad positiva a ingresar.
        material o variante: ítem exactamente uno de los dos (XOR).
        referencia: documento que originó la entrada.
        usuario: reservado para la bitácora (Hito 2).
        costo_unitario: opcional; costo por unidad de la entrada.
            Si se entrega (y hay ``material``), dispara el gancho RF-23
            ``valorizacion.actualizar_costo_promedio(...)``.
        moneda: ``USD`` o ``VES`` del ``costo_unitario``.

    Retorna:
        El ``Stock`` actualizado.

    Nota (Hito 2): el gancho de valorización se dispara únicamente
    cuando se pasa ``costo_unitario``. ``services/lote.py`` (Gaby)
    valúa por su propio camino tras llamar esta función, por lo que no
    pasa costo aquí y no se duplica el cómputo.
    """
    stock = _obtener_o_crear_stock(
        local, material=material, variante=variante
    )
    cantidad = _validar_cantidad(cantidad)
    stock.cantidad_disponible += cantidad
    stock.save()
    registrar_movimiento(
        TipoMovimiento.ENTRADA, local, cantidad, referencia, usuario,
        material=material, variante=variante,
    )
    if costo_unitario is not None and material is not None:
        from backend.apps.inventory.services import actualizar_costo_promedio

        actualizar_costo_promedio(
            material=material,
            local=local,
            cantidad_entrante=cantidad,
            costo_unitario=costo_unitario,
            moneda=moneda,
        )
    return stock


@transaction.atomic
def salida_de_stock(
    local, cantidad, *, material=None, variante=None,
    referencia="", usuario=None,
):
    """Resta cantidad al saldo de un ítem en un local y registra SALIDA.

    Recibe:
        local: local de origen de la salida.
        cantidad: cantidad positiva a retirar.
        material o variante: ítem exactamente uno de los dos (XOR).
        referencia: documento que originó la salida.
        usuario: reservado para la bitácora (Hito 2).

    Retorna:
        El ``MovimientoStock`` registrado.

    Lanza:
        ValueError si el saldo disponible es insuficiente.
    """
    stock = _obtener_o_crear_stock(
        local, material=material, variante=variante
    )
    cantidad = _validar_cantidad(cantidad)
    if stock.cantidad_disponible < cantidad:
        raise ValueError(
            f"Saldo insuficiente en {local.codigo}: "
            f"disponible={stock.cantidad_disponible}, "
            f"requerido={cantidad}."
        )
    stock.cantidad_disponible -= cantidad
    stock.save()
    return registrar_movimiento(
        TipoMovimiento.SALIDA, local, cantidad, referencia, usuario,
        material=material, variante=variante,
    )
