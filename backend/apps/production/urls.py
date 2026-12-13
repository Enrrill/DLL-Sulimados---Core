"""URLs de la API para el módulo producción.

Prefijo global: ``/api/v1/production/`` (ver ``backend/config/urls.py``).

Hito 2: ensamblado de los viewsets de los cinco dominios de ``production``:
máquinas, operaciones, órdenes, pasos y consumos.
"""

from rest_framework.routers import DefaultRouter

from backend.apps.production.views_consumo import ConsumoMaterialViewSet
from backend.apps.production.views_maquina import MaquinaViewSet
from backend.apps.production.views_operacion import OperacionMaquinaViewSet
from backend.apps.production.views_orden import OrdenProduccionViewSet
from backend.apps.production.views_paso import PasoProduccionViewSet

router = DefaultRouter()
router.register(r"maquinas", MaquinaViewSet, basename="production-maquina")
router.register(
    r"operaciones",
    OperacionMaquinaViewSet,
    basename="production-operacion",
)
router.register(r"ordenes", OrdenProduccionViewSet, basename="production-orden")
router.register(r"pasos", PasoProduccionViewSet, basename="production-paso")
router.register(
    r"consumos",
    ConsumoMaterialViewSet,
    basename="production-consumo",
)

urlpatterns = router.urls
