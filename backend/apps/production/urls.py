"""URLs de la API para el módulo producción.

Prefijo global: ``/api/v1/production/`` (ver ``backend/config/urls.py``).

Hito 2: ensamblado de los viewsets de los dominios de ``production``.
Los viewsets de Pablo (``maquinas``, ``operaciones``) ya están implementados;
los de Gaby (``ordenes``, ``pasos``, ``consumos``) se registran cuando su rama
``feature/api-production-ordenes-gaby`` llegue a ``develop``.
"""

from rest_framework.routers import DefaultRouter

from backend.apps.production.views_maquina import MaquinaViewSet
from backend.apps.production.views_operacion import OperacionMaquinaViewSet

router = DefaultRouter()
router.register(r"maquinas", MaquinaViewSet, basename="production-maquina")
router.register(
    r"operaciones",
    OperacionMaquinaViewSet,
    basename="production-operacion",
)

urlpatterns = router.urls
