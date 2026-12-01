"""Vistas de API para el módulo núcleo."""

from rest_framework import viewsets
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