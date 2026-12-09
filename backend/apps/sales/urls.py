"""URLs de la API para el módulo ventas.

Prefijo global: ``/api/v1/sales/`` (ver ``backend/config/urls.py``).

Hito 2: ensamblado de los viewsets de los cuatro dominios de ``sales``.
Los viewsets de Enrrill (``pedidos``, ``facturas``) ya están implementados;
los de Luis (``clientes``, ``cobros``) se registran cuando sus ramas
``feature/api-sales-clientes-cobros-luis`` lleguen a ``develop``.
"""

from rest_framework.routers import DefaultRouter

from backend.apps.sales.views_factura import FacturaViewSet
from backend.apps.sales.views_pedido import PedidoViewSet

router = DefaultRouter()
router.register(r"pedidos", PedidoViewSet, basename="sales-pedido")
router.register(r"facturas", FacturaViewSet, basename="sales-factura")

urlpatterns = router.urls
