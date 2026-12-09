"""Vistas de API para el modulo nucleo."""

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from backend.apps.core import services
from backend.apps.core.models import Local, Usuario
from backend.apps.core.permissions import (
    AccesoLocal,
    SoloAdministrador,
    UsuarioActivo,
    es_global,
)
from backend.apps.core.serializers import (
    CambioPasswordSerializer,
    LocalSerializer,
    PerfilSerializer,
    RestablecerPasswordSerializer,
    UsuarioCreateSerializer,
    UsuarioSerializer,
    UsuarioUpdateSerializer,
)


class LocalViewSet(viewsets.ModelViewSet):
    """CRUD de locales con lectura por alcance y escritura administrativa."""

    serializer_class = LocalSerializer
    search_fields = ["codigo", "nombre", "persona_contacto"]
    ordering_fields = ["codigo", "nombre"]

    def get_permissions(self):
        """Permite lectura a todo usuario activo y escritura solo al admin."""
        if self.action in ("list", "retrieve"):
            clases = [UsuarioActivo, AccesoLocal]
        else:
            clases = [SoloAdministrador]
        return [clase() for clase in clases]

    def get_queryset(self):
        """Filtra locales por alcance y estado activo."""
        queryset = Local.objects.all()
        user = self.request.user

        if not es_global(user):
            local_id = getattr(user, "local_id", None)
            if local_id is None:
                return queryset.none()
            return queryset.filter(pk=local_id, activo=True)

        if self.action == "reactivar":
            return queryset

        activo = self.request.query_params.get("activo")
        if activo is not None:
            if activo.lower() in ("false", "0"):
                return queryset.filter(activo=False)
            if activo.lower() in ("true", "1"):
                return queryset.filter(activo=True)
            return queryset

        return queryset.filter(activo=True)

    def perform_create(self, serializer):
        """Crea el local mediante la capa de servicios."""
        serializer.instance = services.crear_local(serializer.validated_data)

    def perform_update(self, serializer):
        """Actualiza el local mediante la capa de servicios."""
        serializer.instance = services.actualizar_local(
            serializer.instance, serializer.validated_data
        )

    def perform_destroy(self, instance):
        """Aplica borrado logico en vez de eliminar la fila."""
        services.dar_de_baja_local(instance)

    @action(detail=True, methods=["post"])
    def reactivar(self, request, pk=None):
        """Reactiva un local dado de baja."""
        local = self.get_object()
        services.reactivar_local(local)
        return Response(self.get_serializer(local).data)


class UsuarioViewSet(viewsets.ModelViewSet):
    """Gestion administrativa de usuarios del sistema."""

    queryset = Usuario.objects.all().select_related("local")
    permission_classes = [SoloAdministrador]
    filterset_fields = ["rol", "es_global", "activo", "local"]
    search_fields = ["nombre_usuario", "correo", "nombre", "apellido"]
    ordering_fields = ["nombre_usuario", "correo", "rol", "creado_en"]
    http_method_names = [
        "get",
        "post",
        "put",
        "patch",
        "delete",
        "head",
        "options",
    ]

    def get_serializer_class(self):
        """Selecciona el serializer segun la accion solicitada."""
        if self.action == "create":
            return UsuarioCreateSerializer
        if self.action in ("update", "partial_update"):
            return UsuarioUpdateSerializer
        if self.action == "restablecer_password":
            return RestablecerPasswordSerializer
        return UsuarioSerializer

    def perform_create(self, serializer):
        """Crea el usuario mediante la capa de servicios."""
        serializer.instance = services.crear_usuario(
            serializer.validated_data
        )

    def perform_update(self, serializer):
        """Actualiza el usuario mediante la capa de servicios."""
        serializer.instance = services.actualizar_usuario(
            serializer.instance, serializer.validated_data
        )

    def perform_destroy(self, instance):
        """Aplica borrado logico y evita la autodesactivacion."""
        if instance.pk == self.request.user.pk:
            raise ValidationError(
                {"detail": "No puedes desactivar tu propio usuario."}
            )
        services.dar_de_baja_usuario(instance)

    @action(detail=True, methods=["post"])
    def activar(self, request, pk=None):
        """Reactiva un usuario dado de baja."""
        usuario = self.get_object()
        services.reactivar_usuario(usuario)
        return Response(UsuarioSerializer(usuario).data)

    @action(detail=True, methods=["post"], url_path="restablecer-password")
    def restablecer_password(self, request, pk=None):
        """Restablece la contrasena de un usuario desde administracion."""
        usuario = self.get_object()
        serializer = RestablecerPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.restablecer_password(
            usuario, serializer.validated_data["password"]
        )
        return Response({"detail": "Contrasena restablecida."})


class PerfilUsuarioView(APIView):
    """Consulta y edicion del perfil del usuario autenticado."""

    permission_classes = [UsuarioActivo]

    def get(self, request):
        """Devuelve el perfil del usuario autenticado."""
        serializer = PerfilSerializer(request.user)
        return Response(serializer.data)

    def patch(self, request):
        """Actualiza los datos editables del perfil propio."""
        serializer = PerfilSerializer(
            request.user, data=request.data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        usuario = services.actualizar_perfil(
            request.user, serializer.validated_data
        )
        return Response(PerfilSerializer(usuario).data)


class CambiarPasswordView(APIView):
    """Cambio de contrasena propia con verificacion de la actual."""

    permission_classes = [UsuarioActivo]

    def post(self, request):
        """Cambia la contrasena y revoca los refresh tokens."""
        serializer = CambioPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.cambiar_password(request.user, **serializer.validated_data)
        return Response({"detail": "Contrasena actualizada."})
