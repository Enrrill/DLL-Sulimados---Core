"""Valorización por promedio ponderado y alertas de mínimos (RF-23, 24).

Dominio de Pablo. Expone por la fachada ``inventory.services``:
``actualizar_costo_promedio``, ``valorizacion_actual``,
``listar_niveles_minimos`` y ``verificar_niveles_minimos``.

Criterios de valorización (RF-23):
    * El costo se expresa en USD. Las entradas en VES se convierten con
      la tasa vigente de ``core.TasaCambio``.
    * El costo promedio de un material en un local se guarda en el
      ``costo_unitario`` de sus lotes activos (todos comparten el mismo
      promedio tras cada entrada), porque ``Stock`` no tiene campo de
      costo y los modelos están cerrados.
    * El valor del inventario es ``cantidad_disponible × costo promedio``.
"""

from decimal import ROUND_HALF_UP, Decimal

from django.core.exceptions import PermissionDenied
from django.db import IntegrityError, transaction
from django.db.models import Q, QuerySet, Sum

from backend.apps.inventory.choices import Moneda
from backend.apps.inventory.models import Lote, NivelMinimo, Stock
from backend.apps.inventory.permissions import (
    acceso_local_permitido,
    locales_operables,
)

_CENTAVOS = Decimal("0.01")
_CERO = Decimal("0")

# ============================================================
# Utilidades internas
# ============================================================


def _a_decimal(valor, campo):
    """Convierte ``valor`` a Decimal o lanza ValueError con el campo."""
    try:
        return Decimal(str(valor))
    except (ArithmeticError, TypeError, ValueError):
        raise ValueError(f"El campo {campo} debe ser numérico.")


def _tasa_vigente():
    """Devuelve la tasa USD→Bs vigente o lanza ValueError si no hay."""
    from backend.apps.core.models import TasaCambio

    tasa = TasaCambio.obtener_vigente()
    if tasa is None:
        raise ValueError(
            "No hay tasa de cambio vigente para convertir montos en VES."
        )
    return tasa.dolares_a_bs


def _a_usd(monto, moneda):
    """Convierte un monto unitario de ``moneda`` a USD.

    Recibe:
        monto: Decimal en la moneda indicada.
        moneda: ``USD`` o ``VES``.

    Retorna:
        Decimal en USD.

    Lanza:
        ValueError si la moneda no es válida o falta la tasa para VES.
    """
    if moneda == Moneda.USD:
        return monto
    if moneda == Moneda.VES:
        return monto / _tasa_vigente()
    raise ValueError(f"Moneda no admitida: {moneda}.")


def _lotes_activos(material, local):
    """Lotes activos de un material en un local, del más antiguo al más nuevo."""
    return Lote.objects.filter(
        material=material, local=local, activo=True
    ).order_by("fecha_ingreso", "id")


def _costo_promedio_guardado(material, local):
    """Costo promedio vigente (USD) del material en el local.

    Retorna:
        El costo del lote activo más antiguo convertido a USD (todos los
        lotes comparten el promedio tras cada entrada), o None si el
        material no tiene lotes activos en el local.
    """
    lote = _lotes_activos(material, local).first()
    if lote is None:
        return None
    return _a_usd(lote.costo_unitario, lote.moneda)


def _disponible(local, *, material=None, variante=None):
    """Cantidad disponible de un ítem en un local (0 si no hay saldo)."""
    stock = Stock.objects.filter(
        local=local, material=material, variante=variante, activo=True
    ).first()
    return stock.cantidad_disponible if stock else _CERO


# ============================================================
# RF-23 — Valorización por promedio ponderado
# ============================================================


@transaction.atomic
def actualizar_costo_promedio(
    *, material, local, cantidad_entrante, costo_unitario, moneda="USD",
) -> None:
    """Recalcula el costo promedio ponderado del material en un local (RF-23).

    Se invoca después de que la entrada ya se sumó al ``Stock`` (así lo
    hacen ``crear_lote``/``entrada_lote`` y lo hará ``entrada_a_stock``).
    Fórmula::

        promedio = (existente × promedio_anterior
                    + entrante × costo_entrante) / (existente + entrante)

    donde ``existente = disponible_actual − entrante``.

    Recibe:
        material: ``catalog.Material`` que ingresó.
        local: local donde se valúa.
        cantidad_entrante: medida o unidades ingresadas (> 0).
        costo_unitario: costo unitario de la entrada en ``moneda`` (>= 0).
        moneda: ``USD`` o ``VES``.

    Efecto:
        Escribe el nuevo promedio (USD, 2 decimales) en el
        ``costo_unitario`` de todos los lotes activos del material en el
        local. Si no hay lotes activos no hay dónde guardar el costo y
        no hace nada.

    Lanza:
        ValueError si la cantidad no es positiva, el costo es negativo,
        la moneda no es válida o falta la tasa para VES.
    """
    cantidad_entrante = _a_decimal(cantidad_entrante, "cantidad_entrante")
    costo_unitario = _a_decimal(costo_unitario, "costo_unitario")
    if cantidad_entrante <= 0:
        raise ValueError("La cantidad entrante debe ser mayor que cero.")
    if costo_unitario < 0:
        raise ValueError("El costo unitario no puede ser negativo.")
    costo_entrante_usd = _a_usd(costo_unitario, moneda)

    lotes = _lotes_activos(material, local).select_for_update()
    if not lotes.exists():
        return

    existente = max(
        _disponible(local, material=material) - cantidad_entrante, _CERO
    )
    promedio_anterior = _costo_promedio_guardado(material, local)
    if existente == 0 or promedio_anterior is None:
        nuevo_promedio = costo_entrante_usd
    else:
        nuevo_promedio = (
            existente * promedio_anterior
            + cantidad_entrante * costo_entrante_usd
        ) / (existente + cantidad_entrante)

    lotes.update(
        costo_unitario=nuevo_promedio.quantize(_CENTAVOS, ROUND_HALF_UP),
        moneda=Moneda.USD,
    )


def detalle_valorizacion(*, material=None, local=None, locales=None):
    """Valorización por material y local: cantidad, costo y total (RF-23).

    Recibe:
        material: filtra por un ``catalog.Material`` (opcional).
        local: filtra por un ``core.Local`` (opcional).
        locales: queryset/lista de locales permitidos (opcional, alcance).

    Retorna:
        Lista de dicts ``{local, material, cantidad_disponible,
        costo_promedio, valor_total, moneda}`` en USD. Los materiales sin
        lotes activos se valoran con costo 0.
    """
    stocks = Stock.objects.filter(
        material__isnull=False,
        activo=True,
        material__activo=True,
        local__activo=True,
    ).select_related("local", "material")
    if material is not None:
        stocks = stocks.filter(material=material)
    if local is not None:
        stocks = stocks.filter(local=local)
    if locales is not None:
        stocks = stocks.filter(local__in=locales)

    detalle = []
    for stock in stocks.order_by("local__codigo", "material__codigo"):
        costo = _costo_promedio_guardado(stock.material, stock.local) or _CERO
        detalle.append(
            {
                "local": stock.local,
                "material": stock.material,
                "cantidad_disponible": stock.cantidad_disponible,
                "costo_promedio": costo.quantize(_CENTAVOS, ROUND_HALF_UP),
                "valor_total": (stock.cantidad_disponible * costo).quantize(
                    _CENTAVOS, ROUND_HALF_UP
                ),
                "moneda": Moneda.USD,
            }
        )
    return detalle


def valorizacion_actual(*, material=None, local=None) -> Decimal:
    """Costo total del inventario por material y/o local (RF-23).

    Recibe:
        material: ``catalog.Material`` (opcional).
        local: ``core.Local`` (opcional).

    Retorna:
        Decimal en USD con la valorización consolidada de los filtros.
    """
    total = sum(
        (
            fila["valor_total"]
            for fila in detalle_valorizacion(material=material, local=local)
        ),
        _CERO,
    )
    return total.quantize(_CENTAVOS, ROUND_HALF_UP)


# ============================================================
# RF-24 — Niveles mínimos y alertas
# ============================================================


def listar_niveles_minimos(
    usuario, *, local=None
) -> QuerySet[NivelMinimo]:
    """Devuelve los niveles mínimos activos con alcance local (RF-24).

    Recibe:
        usuario: usuario autenticado.
        local: filtra por un local (opcional).

    Retorna:
        QuerySet de ``NivelMinimo`` activos de los locales operables.

    Lanza:
        PermissionDenied si pide un local fuera de su alcance.
    """
    if local is not None and not acceso_local_permitido(usuario, local):
        raise PermissionDenied("No tiene acceso a ese local.")
    niveles = NivelMinimo.objects.filter(
        activo=True,
        local__in=locales_operables(usuario),
    ).filter(
        Q(material__activo=True) | Q(producto__activo=True)
    ).select_related("local", "material", "producto")
    if local is not None:
        niveles = niveles.filter(local=local)
    return niveles


def _validar_nivel(usuario, local, material, producto, cantidad):
    """Valida alcance, XOR material/producto y cantidad de un nivel."""
    if not acceso_local_permitido(usuario, local):
        raise PermissionDenied("No puede administrar niveles de ese local.")
    if (material is None) == (producto is None):
        raise ValueError("Indique un material o un producto, no ambos.")
    cantidad = _a_decimal(cantidad, "cantidad_minima_alerta")
    if cantidad < 0:
        raise ValueError("La cantidad mínima no puede ser negativa.")
    return cantidad


@transaction.atomic
def crear_nivel_minimo(
    usuario, *, local, cantidad_minima_alerta, material=None, producto=None,
) -> NivelMinimo:
    """Crea (o reactiva) el nivel mínimo de un ítem en un local (RF-24).

    Recibe:
        usuario: usuario que administra.
        local: local del nivel.
        cantidad_minima_alerta: umbral de alerta (>= 0).
        material o producto: exactamente uno.

    Retorna:
        El ``NivelMinimo`` creado o reactivado.

    Lanza:
        PermissionDenied fuera de su alcance. ValueError si los datos no
        son válidos o ya existe un nivel activo para ese ítem y local.
    """
    cantidad = _validar_nivel(
        usuario, local, material, producto, cantidad_minima_alerta
    )
    existente = NivelMinimo.objects.select_for_update().filter(
        local=local, material=material, producto=producto
    ).first()
    if existente is not None:
        if existente.activo:
            raise ValueError("Ya existe un nivel mínimo para ese ítem y local.")
        existente.activo = True
        existente.cantidad_minima_alerta = cantidad
        existente.save()
        return existente
    try:
        return NivelMinimo.objects.create(
            local=local,
            material=material,
            producto=producto,
            cantidad_minima_alerta=cantidad,
        )
    except IntegrityError as exc:
        raise ValueError(
            "Ya existe un nivel mínimo para ese ítem y local."
        ) from exc


def actualizar_nivel_minimo(
    usuario, nivel, *, cantidad_minima_alerta
) -> NivelMinimo:
    """Cambia el umbral de un nivel mínimo existente (RF-24).

    Recibe:
        usuario: usuario que administra.
        nivel: ``NivelMinimo`` a modificar.
        cantidad_minima_alerta: nuevo umbral (>= 0).

    Retorna:
        El ``NivelMinimo`` actualizado.

    Lanza:
        PermissionDenied fuera de su alcance. ValueError si el umbral no
        es válido.
    """
    cantidad = _validar_nivel(
        usuario, nivel.local, nivel.material, nivel.producto,
        cantidad_minima_alerta,
    )
    nivel.cantidad_minima_alerta = cantidad
    nivel.save()
    return nivel


def eliminar_nivel_minimo(usuario, nivel) -> None:
    """Desactiva un nivel mínimo (borrado lógico) (RF-24).

    Lanza:
        PermissionDenied fuera de su alcance.
    """
    if not acceso_local_permitido(usuario, nivel.local):
        raise PermissionDenied("No puede administrar niveles de ese local.")
    nivel.activo = False
    nivel.save()


def verificar_niveles_minimos(*, local=None):
    """Compara el stock contra ``NivelMinimo`` y el mínimo global (RF-24).

    * Nivel por material: saldo del material en ese local.
    * Nivel por producto: suma del saldo de todas sus variantes en el local.
    * ``Material.stock_minimo_global``: se compara con el total de todos
      los locales; solo se evalúa cuando no se filtra por local.

    Hay alerta cuando la cantidad disponible es menor que el mínimo.

    Recibe:
        local: ``core.Local`` (opcional; sin él evalúa todos).

    Retorna:
        Lista de dicts ``{alcance, local, tipo_item, item_id, item,
        cantidad_disponible, cantidad_minima}``; ``alcance`` es
        ``LOCAL`` o ``GLOBAL`` y en las globales ``local`` es None.
    """
    from backend.apps.catalog.models import Material

    niveles = NivelMinimo.objects.filter(activo=True).filter(
        Q(material__activo=True) | Q(producto__activo=True)
    ).select_related("local", "material", "producto")
    if local is not None:
        niveles = niveles.filter(local=local)

    alertas = []
    for nivel in niveles.order_by("local__codigo", "id"):
        if nivel.material_id:
            disponible = _disponible(nivel.local, material=nivel.material)
            tipo, item = "MATERIAL", nivel.material
        else:
            disponible = Stock.objects.filter(
                local=nivel.local,
                variante__producto=nivel.producto,
                activo=True,
                variante__activo=True,
            ).aggregate(total=Sum("cantidad_disponible"))["total"] or _CERO
            tipo, item = "PRODUCTO", nivel.producto
        if disponible < nivel.cantidad_minima_alerta:
            alertas.append(
                {
                    "alcance": "LOCAL",
                    "local": nivel.local,
                    "tipo_item": tipo,
                    "item_id": item.id,
                    "item": str(item),
                    "cantidad_disponible": disponible,
                    "cantidad_minima": nivel.cantidad_minima_alerta,
                }
            )

    if local is None:
        materiales = Material.objects.filter(
            activo=True, stock_minimo_global__isnull=False
        ).order_by("codigo")
        for material in materiales:
            total = Stock.objects.filter(
                material=material, activo=True
            ).aggregate(
                total=Sum("cantidad_disponible")
            )["total"] or _CERO
            if total < material.stock_minimo_global:
                alertas.append(
                    {
                        "alcance": "GLOBAL",
                        "local": None,
                        "tipo_item": "MATERIAL",
                        "item_id": material.id,
                        "item": str(material),
                        "cantidad_disponible": total,
                        "cantidad_minima": material.stock_minimo_global,
                    }
                )
    return alertas
