"""Valorización por promedio ponderado y alertas de mínimos (RF-23, 24).

Dominio de Pablo. Implementación en el Hito 1; las firmas públicas
quedan definidas aquí desde el Hito 0 como contrato para el equipo.
"""

from decimal import Decimal

from django.db.models import QuerySet

from backend.apps.inventory.models import NivelMinimo


def actualizar_costo_promedio(
    *, material, local, cantidad_entrante, costo_unitario, moneda="USD",
) -> None:
    """Recalcula el costo promedio del material en un local (RF-23).

    Recibe:
        material: ``catalog.Material`` que ingresó.
        local: local donde se valúa.
        cantidad_entrante: medida o unidades ingresadas.
        costo_unitario: costo unitario de la entrada en ``moneda``.
        moneda: ``USD`` o ``VES``.

    Efecto:
        Actualiza el ``costo_unitario`` de los lotes afectados; lo invoca
        ``entrada_a_stock()`` en el Hito 2.
    """
    raise NotImplementedError(
        "Pendiente: services/valorizacion.py — Pablo (Hito 1)."
    )


def valorizacion_actual(*, material=None, local=None) -> Decimal:
    """Costo total del inventario por material y/o local (RF-23).

    Retorna:
        Decimal con el valorización consolidada.
    """
    raise NotImplementedError(
        "Pendiente: services/valorizacion.py — Pablo (Hito 1)."
    )


def listar_niveles_minimos(
    usuario, *, local=None
) -> QuerySet[NivelMinimo]:
    """Devuelve los niveles mínimos configurados con alcance local (RF-24)."""
    raise NotImplementedError(
        "Pendiente: services/valorizacion.py — Pablo (Hito 1)."
    )


def verificar_niveles_minimos(*, local=None):
    """Compara el stock contra ``NivelMinimo`` y el mínimo global (RF-24).

    Retorna:
        Lista de dicts de alerta: local, ítem, cantidad disponible y
        cantidad mínima.
    """
    raise NotImplementedError(
        "Pendiente: services/valorizacion.py — Pablo (Hito 1)."
    )
