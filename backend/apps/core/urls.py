"""URLs de la API para el módulo núcleo."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from backend.apps.core.views import (
    CsrfView,
    LocalViewSet,
    LoginView,
    LogoutView,
    PerfilUsuarioView,
    UsuarioViewSet,
)

router = DefaultRouter()
router.register(r"locales", LocalViewSet, basename="local")
router.register(r"usuarios", UsuarioViewSet, basename="usuario")

urlpatterns = [
    path("auth/csrf/", CsrfView.as_view(), name="auth-csrf"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("", include(router.urls)),
    path("perfil/", PerfilUsuarioView.as_view(), name="perfil-usuario"),
]