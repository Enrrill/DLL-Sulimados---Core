"""URLs de la API para el módulo inventario.

Prefijo global: ``/api/v1/inventory/`` (ver ``backend/config/urls.py``).
Registro de viewsets por dominio; Enrrill coordina el Router completo
en el Hito 2 con los viewsets de Gaby, Luis y Pablo.
"""

from rest_framework.routers import DefaultRouter

from backend.apps.inventory.views_stock import (
    MovimientoStockViewSet,
    StockViewSet,
)

router = DefaultRouter()
router.register(r"stocks", StockViewSet, basename="inventory-stock")
router.register(
    r"movimientos",
    MovimientoStockViewSet,
    basename="inventory-movimiento",
)
# Hito 2: lotes (Gaby), guias-transferencia (Luis),
# niveles-minimos y valorizacion (Pablo).

urlpatterns = router.urls
