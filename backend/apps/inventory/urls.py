"""URLs de la API para el módulo inventario.

Prefijo global: ``/api/v1/inventory/`` (ver ``backend/config/urls.py``).
Registro de viewsets por dominio; Enrrill coordina el Router completo
en el Hito 2 con los viewsets de Gaby, Luis y Pablo.
"""

from rest_framework.routers import DefaultRouter

from backend.apps.inventory.views_lote import LoteViewSet
from backend.apps.inventory.views_stock import (
    MovimientoStockViewSet,
    StockViewSet,
)
from backend.apps.inventory.views_transferencia import (
    GuiaTransferenciaViewSet,
)
from backend.apps.inventory.views_valorizacion import (
    AlertaStockViewSet,
    NivelMinimoViewSet,
    ValorizacionViewSet,
)

router = DefaultRouter()
router.register(r"stocks", StockViewSet, basename="inventory-stock")
router.register(
    r"movimientos",
    MovimientoStockViewSet,
    basename="inventory-movimiento",
)
router.register(r"lotes", LoteViewSet, basename="inventory-lote")
router.register(
    r"guias-transferencia",
    GuiaTransferenciaViewSet,
    basename="inventory-guia-transferencia",
)
router.register(
    r"niveles-minimos",
    NivelMinimoViewSet,
    basename="inventory-nivel-minimo",
)
router.register(
    r"alertas-stock",
    AlertaStockViewSet,
    basename="inventory-alerta-stock",
)
router.register(
    r"valorizacion",
    ValorizacionViewSet,
    basename="inventory-valorizacion",
)

urlpatterns = router.urls
