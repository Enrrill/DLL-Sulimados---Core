"""URLs de la API para el modulo recursos humanos (RF-48)."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from backend.apps.hr.views import TrabajadorLocalViewSet, TrabajadorViewSet

router = DefaultRouter()
router.register(r"trabajadores", TrabajadorViewSet, basename="trabajador")
router.register(
    r"trabajador-locales",
    TrabajadorLocalViewSet,
    basename="trabajador-local",
)

urlpatterns = [
    path("", include(router.urls)),
]
