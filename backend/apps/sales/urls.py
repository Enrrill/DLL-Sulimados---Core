"""URLs de la API para el módulo ventas.

Prefijo global: ``/api/v1/sales/`` (ver ``backend/config/urls.py``).

Hito 2: ensamblado de los viewsets de los cuatro dominios de ``sales``:
pedidos, facturas, clientes y cobros.
"""

from rest_framework.routers import DefaultRouter

from backend.apps.sales.views_cliente import ClienteViewSet
from backend.apps.sales.views_cobro import CobroViewSet
from backend.apps.sales.views_factura import FacturaViewSet
from backend.apps.sales.views_pedido import PedidoViewSet

router = DefaultRouter()
router.register(r"pedidos", PedidoViewSet, basename="sales-pedido")
router.register(r"facturas", FacturaViewSet, basename="sales-factura")
router.register(r"clientes", ClienteViewSet, basename="sales-cliente")
router.register(r"cobros", CobroViewSet, basename="sales-cobro")

urlpatterns = router.urls
