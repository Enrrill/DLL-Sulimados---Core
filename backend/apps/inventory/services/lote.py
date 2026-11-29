"""Lotes, consumo por medición, desperdicio y estados (RF-18..20, 22).

Dominio de Gaby. Implementación en el Hito 1; las firmas públicas
quedan definidas aquí desde el Hito 0 como contrato para el equipo.
"""

from django.db.models import QuerySet

from backend.apps.inventory.models import Lote, MovimientoStock


def listar_lotes(usuario, *, local=None, material=None, estado=None) -> QuerySet:
    """Devuelve los lotes visibles por el usuario con sus filtros (RF-18)."""
    raise NotImplementedError(
        "Pendiente: services/lote.py — Gaby (Hito 1)."
    )


def crear_lote(
    *, material, local, numero_lote, cantidad, costo_unitario,
    moneda="USD", fecha_vencimiento=None, origen="DIRECTA", usuario=None,
) -> Lote:
    """Crea un lote con su entrada trazable y lo suma al stock (RF-18).

    Recibe:
        material: ``catalog.Material`` del lote.
        local: local de ingreso.
        numero_lote: código único del lote.
        cantidad: longitud o unidades iniciales.
        costo_unitario: costo por unidad en ``moneda``.
        moneda: ``USD`` o ``VES``.
        fecha_vencimiento: opcional; habilita estado descartable.
        origen: ``DIRECTA``, ``COMPRA``, ``TRANSFERENCIA`` o ``DEVOLUCION``.
        usuario: reservado para la bitácora (Hito 2).

    Retorna:
        El ``Lote`` creado.
    """
    raise NotImplementedError(
        "Pendiente: services/lote.py — Gaby (Hito 1)."
    )


def entrada_lote(
    lote, *, cantidad, referencia="", origen="DIRECTA", usuario=None,
) -> Lote:
    """Incrementa un lote existente con una entrada trazable (RF-18).

    Retorna:
        El ``Lote`` actualizado.
    """
    raise NotImplementedError(
        "Pendiente: services/lote.py — Gaby (Hito 1)."
    )


def consumir_lote(
    lote, *, cantidad, usuario=None, referencia="",
) -> MovimientoStock:
    """Descuenta del lote la cantidad consumida por medición (RF-19).

    Recibe:
        lote: lote del que se consume (continuo por longitud,
            contable por unidades).
        cantidad: medida consumida; nunca mayor que el saldo.
        usuario: reservado para la bitácora (Hito 2).
        referencia: orden u operación que origina el consumo.

    Retorna:
        El ``MovimientoStock`` de salida generado.

    Lanza:
        ValueError si el saldo del lote o del stock es insuficiente, o
        si el lote está vencido (estado descartable automático).
    """
    raise NotImplementedError(
        "Pendiente: services/lote.py — Gaby (Hito 1)."
    )


def marcar_desperdicio(lote, *, motivo, usuario=None) -> Lote:
    """Marca el sobrante no aprovechable de un lote como desperdicio
    (RF-20) y consolida su estado.

    Retorna:
        El ``Lote`` con su estado consolidado.
    """
    raise NotImplementedError(
        "Pendiente: services/lote.py — Gaby (Hito 1)."
    )


def cambiar_estado_lote(lote, *, estado, usuario=None) -> Lote:
    """Cambia el estado híbrido del lote (RF-22): consignado, en
    tránsito, reservado, dañado o vencido.

    Retorna:
        El ``Lote`` actualizado.
    """
    raise NotImplementedError(
        "Pendiente: services/lote.py — Gaby (Hito 1)."
    )
