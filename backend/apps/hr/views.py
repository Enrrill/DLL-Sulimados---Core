"""Vistas de API para el modulo recursos humanos (RF-48)."""

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from backend.apps.hr import services
from backend.apps.hr.models import TrabajadorLocal
from backend.apps.hr.permissions import (
    PuedeGestionarRRHH,
    es_global,
    trabajadores_gestionados,
)
from backend.apps.hr.serializers import (
    TrabajadorLocalCreateSerializer,
    TrabajadorLocalSerializer,
    TrabajadorLocalUpdateSerializer,
    TrabajadorSerializer,
    TrabajadorWriteSerializer,
)


class TrabajadorViewSet(viewsets.ModelViewSet):
    """CRUD de trabajadores con alcance global o por local del gerente."""

    permission_classes = [PuedeGestionarRRHH]
    filterset_fields = ["cargo", "activo"]
    search_fields = ["nombre_completo", "correo", "telefono"]
    ordering_fields = ["nombre_completo", "fecha_ingreso", "cargo"]
    http_method_names = [
        "get",
        "post",
        "put",
        "patch",
        "delete",
        "head",
        "options",
    ]

    def get_queryset(self):
        """Filtra trabajadores segun el alcance del usuario."""
        return (
            trabajadores_gestionados(self.request.user)
            .select_related("usuario")
            .prefetch_related("asignaciones__local")
        )

    def get_serializer_class(self):
        """Selecciona el serializer de lectura o escritura."""
        if self.action in ("create", "update", "partial_update"):
            return TrabajadorWriteSerializer
        return TrabajadorSerializer

    def perform_create(self, serializer):
        """Crea el trabajador y asigna el local del gerente si aplica."""
        user = self.request.user
        local_inicial = None if es_global(user) else user.local
        serializer.instance = services.crear_trabajador(
            serializer.validated_data,
            local_inicial=local_inicial,
        )

    def perform_update(self, serializer):
        """Actualiza el trabajador mediante la capa de servicios."""
        serializer.instance = services.actualizar_trabajador(
            serializer.instance, serializer.validated_data
        )

    def perform_destroy(self, instance):
        """Aplica borrado logico en vez de eliminar la fila."""
        services.dar_de_baja_trabajador(instance)

    def create(self, request, *args, **kwargs):
        """Crea y devuelve la representacion completa del trabajador."""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(
            TrabajadorSerializer(serializer.instance).data,
            status=status.HTTP_201_CREATED,
        )

    def update(self, request, *args, **kwargs):
        """Actualiza y devuelve la representacion completa del trabajador."""
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(
            instance, data=request.data, partial=partial
        )
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(TrabajadorSerializer(serializer.instance).data)

    @action(detail=True, methods=["post"])
    def activar(self, request, pk=None):
        """Reactiva un trabajador dado de baja."""
        trabajador = self.get_object()
        services.reactivar_trabajador(trabajador)
        return Response(TrabajadorSerializer(trabajador).data)


class TrabajadorLocalViewSet(viewsets.ModelViewSet):
    """Gestion de asignaciones multi-local de trabajadores."""

    permission_classes = [PuedeGestionarRRHH]
    filterset_fields = ["activo", "es_principal", "trabajador", "local"]
    search_fields = [
        "trabajador__nombre_completo",
        "local__codigo",
        "local__nombre",
    ]
    ordering_fields = [
        "trabajador__nombre_completo",
        "local__codigo",
        "-es_principal",
    ]

    def get_queryset(self):
        """Filtra asignaciones segun el alcance del usuario."""
        queryset = TrabajadorLocal.objects.select_related(
            "trabajador", "local"
        )
        user = self.request.user

        if not es_global(user):
            local_id = getattr(user, "local_id", None)
            if local_id is None:
                return queryset.none()
            queryset = queryset.filter(local_id=local_id)

        return queryset

    def get_serializer_class(self):
        """Selecciona el serializer segun la accion."""
        if self.action == "create":
            return TrabajadorLocalCreateSerializer
        if self.action in ("update", "partial_update"):
            return TrabajadorLocalUpdateSerializer
        return TrabajadorLocalSerializer

    def perform_create(self, serializer):
        """Crea o reactiva la asignacion mediante servicios."""
        serializer.instance = services.crear_asignacion(
            serializer.validated_data
        )

    def perform_update(self, serializer):
        """Actualiza la asignacion mediante servicios."""
        serializer.instance = services.actualizar_asignacion(
            serializer.instance, serializer.validated_data
        )

    def perform_destroy(self, instance):
        """Aplica borrado logico y mantiene un local principal activo."""
        services.dar_de_baja_asignacion(instance)

    def create(self, request, *args, **kwargs):
        """Crea la asignacion y devuelve su representacion completa."""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(
            TrabajadorLocalSerializer(serializer.instance).data,
            status=status.HTTP_201_CREATED,
        )

    def update(self, request, *args, **kwargs):
        """Actualiza y devuelve la representacion completa de la asignacion."""
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(
            instance, data=request.data, partial=partial
        )
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(TrabajadorLocalSerializer(serializer.instance).data)

    @action(detail=True, methods=["post"], url_path="marcar-principal")
    def marcar_principal(self, request, pk=None):
        """Marca la asignacion como local principal del trabajador."""
        asignacion = self.get_object()
        services.marcar_principal(asignacion)
        return Response(TrabajadorLocalSerializer(asignacion).data)
