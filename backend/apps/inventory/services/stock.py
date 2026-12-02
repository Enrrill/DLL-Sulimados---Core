"""Consultas de stock con alcance multi-local (RF-16 y RF-17).

Dominio de Enrrill. Aplica el scope por defecto (cada local solo ve y
opera su stock) y la vista consolidada para usuarios ``es_global``.
"""

from django.core.exceptions import PermissionDenied
from django.db.models import Q, QuerySet, Sum

from backend.apps.core.models import Local
from backend.apps.inventory.models import Stock
from backend.apps.inventory.permissions import (
    acceso_local_permitido,
    locales_operables,
)

TIPOS_ITEM = ("material", "producto")


def _locales_visibles(usuario, local):
    """Resuelve los locales visibles validando el alcance (RF-16).

    Retorna:
        Queryset de locales permitidos.

    Lanza:
        PermissionDenied si el usuario no opera el local pedido.
    """
    if local is None:
        return locales_operables(usuario)
    if not acceso_local_permitido(usuario, local):
        raise PermissionDenied(
            f"Sin acceso al local {local.codigo}."
        )
    return Local.objects.filter(pk=local.pk)


def listar_stock(
    usuario, *, local=None, tipo=None, search=None
) -> QuerySet:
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
    if tipo is not None and tipo not in TIPOS_ITEM:
        raise ValueError(
            f"Tipo de ítem no admitido: {tipo}. "
            f"Use uno de {TIPOS_ITEM}."
        )
    qs = Stock.objects.filter(
        local__in=_locales_visibles(usuario, local), activo=True
    ).filter(
        Q(material__activo=True)
        | Q(variante__activo=True, variante__producto__activo=True)
    ).select_related(
        "local", "material", "variante", "variante__producto"
    )
    if tipo == "material":
        qs = qs.filter(material__isnull=False)
    elif tipo == "producto":
        qs = qs.filter(variante__isnull=False)
    if search:
        qs = qs.filter(
            Q(material__nombre__icontains=search)
            | Q(material__codigo__icontains=search)
            | Q(variante__sku__icontains=search)
            | Q(variante__producto__nombre__icontains=search)
        )
    return qs


def obtener_stock(usuario, stock_id) -> Stock:
    """Recupera un stock por id validando el alcance del usuario.

    Retorna:
        El ``Stock`` solicitado.

    Lanza:
        Stock.DoesNotExist si no existe (DRF responde 404).
        PermissionDenied si pertenece a un local no operable.
    """
    stock = Stock.objects.select_related(
        "local", "material", "variante", "variante__producto"
    ).get(pk=stock_id, activo=True)
    if not acceso_local_permitido(usuario, stock.local):
        raise PermissionDenied(
            f"Sin acceso al stock del local {stock.local.codigo}."
        )
    return stock


def consolidado_global(usuario):
    """Consolida el stock de todos los locales (RF-16).

    Retorna:
        Lista de dicts con tipo, código, nombre, cantidad total y
        cantidad reservada por material/variante.

    Lanza:
        PermissionDenied si el usuario no tiene alcance global.
    """
    es_global = (
        getattr(usuario, "is_superuser", False) or usuario.es_global
    )
    if not es_global:
        raise PermissionDenied(
            "El consolidado global requiere alcance global (RF-16)."
        )
    filas = (
        Stock.objects.filter(
            local__in=locales_operables(usuario), activo=True
        )
        .filter(
            Q(material__activo=True)
            | Q(variante__activo=True, variante__producto__activo=True)
        )
        .values(
            "material_id",
            "variante_id",
            "material__codigo",
            "material__nombre",
            "variante__sku",
            "variante__producto__nombre",
        )
        .annotate(
            cantidad_total=Sum("cantidad_disponible"),
            cantidad_reservada_total=Sum("cantidad_reservada"),
        )
        .order_by("material__codigo", "variante__sku")
    )
    consolidado = []
    for fila in filas:
        es_material = fila["material_id"] is not None
        consolidado.append(
            {
                "tipo": "material" if es_material else "producto",
                "item_codigo": (
                    fila["material__codigo"]
                    if es_material
                    else fila["variante__sku"]
                ),
                "item_nombre": (
                    fila["material__nombre"]
                    if es_material
                    else fila["variante__producto__nombre"]
                ),
                "cantidad_total": fila["cantidad_total"],
                "cantidad_reservada_total": fila[
                    "cantidad_reservada_total"
                ],
            }
        )
    return consolidado
