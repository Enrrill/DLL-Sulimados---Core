"""Consultas de stock con alcance multi-local (RF-16 y RF-17).

Dominio de Enrrill. Implementación en el Hito 1; las firmas públicas
quedan definidas aquí desde el Hito 0 como contrato para el equipo.
"""

from django.db.models import QuerySet

from backend.apps.inventory.models import Stock


def listar_stock(usuario, *, local=None, tipo=None, search=None) -> QuerySet:
    """Devuelve el queryset de stock visible por el usuario (RF-16).

    Recibe:
        usuario: usuario autenticado; su ``local`` y ``es_global``
            determinan el alcance por defecto.
        local: local específico a filtrar (requiere alcance permitido).
        tipo: ``material`` o ``producto`` (las dos vistas, RF-17).
        search: texto libre sobre código/nombre del ítem.

    Retorna:
        QuerySet de ``Stock`` acotado al alcance del usuario.
    """
    raise NotImplementedError(
        "Pendiente: services/stock.py — Enrrill (Hito 1)."
    )


def obtener_stock(usuario, stock_id) -> Stock:
    """Recupera un stock por id validando el alcance del usuario.

    Retorna:
        El ``Stock`` solicitado.

    Lanza:
        ValueError si el stock pertenece a un local no operable.
    """
    raise NotImplementedError(
        "Pendiente: services/stock.py — Enrrill (Hito 1)."
    )


def consolidado_global(usuario):
    """Consolida el stock de todos los locales (solo ``es_global``, RF-16).

    Retorna:
        Lista de dicts con material/variante y cantidad total.
    """
    raise NotImplementedError(
        "Pendiente: services/stock.py — Enrrill (Hito 1)."
    )
