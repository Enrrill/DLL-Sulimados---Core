"""Vistas de API para el módulo núcleo."""

from django.contrib.auth import authenticate, login, logout
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import permissions, status, viewsets
from rest_framework.authentication import SessionAuthentication
from rest_framework.response import Response
from rest_framework.views import APIView

from backend.apps.core.models import Local, Usuario
from backend.apps.core.permissions import (
    EsAdministrador,
    EsAdministradorOGerente,
    UsuarioActivo,
)
from backend.apps.core.serializers import LocalSerializer, UsuarioSerializer


class LocalViewSet(viewsets.ModelViewSet):
    queryset = Local.objects.filter(activo=True)
    serializer_class = LocalSerializer

    def get_permissions(self):
        if self.action in ("retrieve", "list"):
            permission_classes = [EsAdministradorOGerente]
        else:
            permission_classes = [EsAdministrador]
        return [permission() for permission in permission_classes]


class UsuarioViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Usuario.objects.filter(activo=True)
    serializer_class = UsuarioSerializer
    permission_classes = [EsAdministrador]


class PerfilUsuarioView(APIView):
    permission_classes = [UsuarioActivo]

    def get(self, request):
        serializer = UsuarioSerializer(request.user)
        return Response(serializer.data)


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({"detail": "Cookie CSRF establecida."})


@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        nombre_usuario = request.data.get("nombre_usuario")
        password = request.data.get("password")

        if not nombre_usuario or not password:
            return Response(
                {"detail": "Debes enviar nombre_usuario y password."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        usuario = authenticate(
            request,
            username=nombre_usuario,
            password=password,
        )

        if usuario is None:
            return Response(
                {"detail": "Usuario o contraseña incorrectos."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        if not usuario.activo:
            return Response(
                {"detail": "Este usuario está deshabilitado."},
                status=status.HTTP_403_FORBIDDEN,
            )

        login(request, usuario)
        return Response(UsuarioSerializer(usuario).data)


@method_decorator(csrf_protect, name="dispatch")
class LogoutView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)