"""Servicios de consumo de materiales en pasos de producción (RF-32, RF-34).

Dominio de Gaby: cada consumo descuenta material de un ``Lote`` o de un
``Stock`` (nunca ambos) y deja la traza del ``MovimientoStock`` generado.
"""

from decimal import Decimal, InvalidOperation

from django.core.exceptions import PermissionDenied
from django.db import transaction

from backend.apps.catalog.models import UnidadMedida
from backend.apps.inventory.services import consumir_lote, salida_de_stock
from backend.apps.production.choices import (
    EstadoOrdenProduccion,
    EstadoPasoProduccion,
    TipoConsumo,
)
from backend.apps.production.models import ConsumoMaterial, PasoProduccion
from backend.apps.production.permissions import (
    acceso_local_permitido,
    locales_operables,
)

_ESTADOS_ORDEN_SIN_CONSUMO = (
    EstadoOrdenProduccion.TERMINADA,
    EstadoOrdenProduccion.ANULADA,
)


def _a_decimal(valor, campo):
    """Convierte un valor a ``Decimal`` finito con mensaje de error claro.

    Lanza:
        ValueError si el valor no es numérico o no es finito.
    """
    try:
        numero = Decimal(str(valor))
    except (InvalidOperation, TypeError, ValueError) as exc:
        raise ValueError(f"{campo} debe ser un valor numérico.") from exc
    if not numero.is_finite():
        raise ValueError(f"{campo} debe ser un valor numérico finito.")
    return numero


def _validar_alcance(usuario, local, accion):
    """Valida el alcance multi-local del usuario sobre un local.

    Lanza:
        PermissionDenied si el usuario no puede operar ese local.
    """
    if usuario is not None and not acceso_local_permitido(usuario, local):
        raise PermissionDenied(f"Sin acceso al local {local.codigo} para {accion}.")


def _resolver_unidad(unidad_medida):
    """Acepta una instancia ``UnidadMedida`` o su ID y devuelve la instancia.

    Lanza:
        ValueError si la unidad no existe.
    """
    if isinstance(unidad_medida, UnidadMedida):
        return unidad_medida
    try:
        return UnidadMedida.objects.get(pk=unidad_medida)
    except (UnidadMedida.DoesNotExist, TypeError, ValueError) as exc:
        raise ValueError("La unidad de medida no existe.") from exc


def _resolver_paso(paso):
    """Reobtiene el paso con sus relaciones mínimas para validar consumo."""
    return (
        PasoProduccion.objects.select_related("local", "orden_produccion")
        .get(pk=paso.pk)
    )


def _filtrar_por(qs, campo, valor, modelo):
    """Filtra por instancia o identificador con ``ValueError`` uniforme.

    Lanza:
        ValueError si el identificador no es válido.
    """
    if valor is None:
        return qs
    if isinstance(valor, modelo):
        return qs.filter(**{campo: valor})
    try:
        return qs.filter(**{campo: int(valor)})
    except (TypeError, ValueError) as exc:
        raise ValueError(
            f"El identificador de {campo} no es válido."
        ) from exc


def _referencia(paso, tipo):
    """Compone la referencia corta del movimiento de inventario."""
    orden = paso.orden_produccion
    return f"{orden.codigo} | PASO {paso.orden_paso} | {tipo}"[:100]


def listar_consumos(
    usuario, *, paso=None, orden_produccion=None, tipo=None
):
    """Lista consumos activos visibles según alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        paso: ``PasoProduccion`` o su ID opcional.
        orden_produccion: ``OrdenProduccion`` o su ID opcional.
        tipo: Valor de ``TipoConsumo`` opcional.

    Retorna:
        QuerySet de ``ConsumoMaterial``.

    Lanza:
        ValueError si un identificador o tipo no es válido.
    """
    from backend.apps.production.models import OrdenProduccion

    qs = (
        ConsumoMaterial.objects.filter(
            activo=True, paso__local__in=locales_operables(usuario)
        )
        .select_related(
            "paso",
            "paso__orden_produccion",
            "paso__local",
            "lote",
            "stock",
            "unidad_medida",
        )
        .order_by("id")
    )
    qs = _filtrar_por(qs, "paso", paso, PasoProduccion)
    qs = _filtrar_por(
        qs,
        "paso__orden_produccion",
        orden_produccion,
        OrdenProduccion,
    )
    if tipo:
        if tipo not in TipoConsumo.values:
            raise ValueError(f"Tipo de consumo no admitido: {tipo}.")
        qs = qs.filter(tipo=tipo)
    return qs


@transaction.atomic
def registrar_consumo(
    paso,
    *,
    cantidad_consumida,
    unidad_medida,
    lote=None,
    stock=None,
    tipo=TipoConsumo.USO,
    motivo_desperdicio="",
    usuario=None,
):
    """Registra un consumo de material sobre un paso ``EN_PROCESO``.

    Recibe:
        paso: Instancia ``PasoProduccion`` en proceso.
        cantidad_consumida: Cantidad positiva a descontar.
        unidad_medida: Instancia ``catalog.UnidadMedida`` (o su ID).
        lote: Instancia ``inventory.Lote`` opcional (XOR con ``stock``).
        stock: Instancia ``inventory.Stock`` opcional (XOR con ``lote``).
        tipo: ``USO`` o ``DESPERDICIO``.
        motivo_desperdicio: Obligatorio cuando ``tipo`` es ``DESPERDICIO``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``ConsumoMaterial`` creada con ``movimiento_stock_id``.

    Lanza:
        PermissionDenied sin alcance sobre el local del paso.
        ValueError si el paso/orden no admiten consumo, el ítem no coincide
        con el local, la cantidad es inválida o el inventario es insuficiente.

    Nota:
        ``consumir_lote`` marca un lote vencido como ``VENCIDO``; como esta
        operación corre en una transacción externa, el error revierte también
        esa marca. La fuente de verdad del estado sigue siendo ``inventory``.
    """
    paso = _resolver_paso(paso)
    _validar_alcance(usuario, paso.local, "registrar consumos")

    if not paso.activo:
        raise ValueError("El paso está dado de baja.")
    if paso.estado != EstadoPasoProduccion.EN_PROCESO:
        raise ValueError("Solo se registran consumos en pasos EN_PROCESO.")
    if paso.orden_produccion.estado in _ESTADOS_ORDEN_SIN_CONSUMO:
        raise ValueError(
            "No se registran consumos en órdenes terminadas o anuladas."
        )
    if tipo not in TipoConsumo.values:
        raise ValueError(f"Tipo de consumo no admitido: {tipo}.")

    cantidad = _a_decimal(cantidad_consumida, "cantidad_consumida")
    if cantidad <= 0:
        raise ValueError("La cantidad consumida debe ser positiva.")
    if (lote is None) == (stock is None):
        raise ValueError("Debe indicar un lote o un stock, pero no ambos.")

    motivo = (motivo_desperdicio or "").strip()
    if len(motivo) > 200:
        raise ValueError("El motivo no puede superar 200 caracteres.")
    if tipo == TipoConsumo.DESPERDICIO and not motivo:
        raise ValueError("Debe indicar el motivo del desperdicio.")

    unidad_medida = _resolver_unidad(unidad_medida)
    if lote is not None:
        movimiento = _consumir_desde_lote(
            paso, lote, cantidad, unidad_medida, tipo, usuario
        )
    else:
        movimiento = _consumir_desde_stock(
            paso, stock, cantidad, unidad_medida, tipo, usuario
        )

    return ConsumoMaterial.objects.create(
        paso=paso,
        lote=lote,
        stock=stock,
        cantidad_consumida=cantidad,
        unidad_medida=unidad_medida,
        tipo=tipo,
        motivo_desperdicio=motivo,
        movimiento_stock_id=movimiento.pk,
    )


def _consumir_desde_lote(
    paso, lote, cantidad, unidad_medida, tipo, usuario
):
    """Valida el lote y descuenta inventario vía ``consumir_lote``.

    Lanza:
        ValueError si el lote no pertenece al local del paso, está dado de
        baja o su unidad no coincide con la indicada.
    """
    if not lote.activo:
        raise ValueError("El lote indicado está dado de baja.")
    if lote.local_id != paso.local_id:
        raise ValueError(
            "El lote no pertenece al local donde se ejecuta el paso."
        )
    if lote.material.unidad_medida_id != unidad_medida.id:
        raise ValueError(
            "La unidad de medida no coincide con la del material del lote."
        )
    return consumir_lote(
        lote,
        cantidad=cantidad,
        usuario=usuario,
        referencia=_referencia(paso, tipo),
    )


def _consumir_desde_stock(
    paso, stock, cantidad, unidad_medida, tipo, usuario
):
    """Valida el stock y descuenta inventario vía ``salida_de_stock``.

    A diferencia de ``_consumir_desde_lote``, el descuento ocurre después de
    validar para no mover saldo de un ítem ajeno al paso.

    Lanza:
        ValueError si el stock no pertenece al local del paso, está dado de
        baja o su unidad no coincide con la indicada.
    """
    if not stock.activo:
        raise ValueError("El stock indicado está dado de baja.")
    if stock.local_id != paso.local_id:
        raise ValueError(
            "El stock no pertenece al local donde se ejecuta el paso."
        )
    if (
        stock.material_id is not None
        and stock.material.unidad_medida_id != unidad_medida.id
    ):
        raise ValueError(
            "La unidad de medida no coincide con la del material del stock."
        )
    return salida_de_stock(
        paso.local,
        cantidad,
        material=stock.material,
        variante=stock.variante,
        referencia=_referencia(paso, tipo),
        usuario=usuario,
    )
