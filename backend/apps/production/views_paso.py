"""Vistas de pasos de producción (RF-31).

Los viewsets solo despachan a la capa de servicios y a los serializadores;
no contienen lógica de negocio.
"""

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.core.models import Local
from backend.apps.production import services
from backend.apps.production.models import PasoProduccion
from backend.apps.production.permissions import (
    PermisoProduccion,
    TienePermisoProduccion,
)
from backend.apps.production.serializers.paso import (
    ActualizarPasoProduccionSerializer,
    AsignarTrabajadorSerializer,
    CrearPasoProduccionSerializer,
    PasoProduccionSerializer,
)
from backend.apps.production.services.paso import actualizar_paso

_PERMISO_POR_ACCION = {
    "list": PermisoProduccion.ORDEN_VER,
    "retrieve": PermisoProduccion.ORDEN_VER,
    "create": PermisoProduccion.PASO_OPERAR,
    "partial_update": PermisoProduccion.PASO_OPERAR,
    "iniciar": PermisoProduccion.PASO_OPERAR,
    "terminar": PermisoProduccion.PASO_OPERAR,
    "asignar": PermisoProduccion.PASO_OPERAR,
}


def _local_de_peticion(request):
    """Resuelve el query param ``local`` a una instancia o None.

    Retorna:
        ``Local`` o None si no se envió; DRF responde 404 si no existe.
    """
    local_id = request.query_params.get("local")
    if local_id in (None, ""):
        return None
    try:
        return Local.objects.get(pk=local_id)
    except (ValueError, Local.DoesNotExist):
        raise NotFound("Local no encontrado.")


def _ejecutar_servicio(funcion, *args, **kwargs):
    """Ejecuta un servicio traduciendo sus errores a respuestas DRF.

    Lanza:
        PermissionDenied (DRF) si el servicio deniega el alcance.
        ValidationError (DRF) si el servicio detecta datos inválidos.
    """
    try:
        return funcion(*args, **kwargs)
    except DjangoPermissionDenied as exc:
        raise PermissionDenied(str(exc)) from exc
    except ValueError as exc:
        raise ValidationError({"detail": str(exc)}) from exc


class PasoProduccionViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """Pasos de la ruta multi-local con scope por local (RF-31).

    Filtros: ``orden_produccion``, ``local``, ``estado``.
    Acciones: ``POST {id}/iniciar/``, ``POST {id}/terminar/``,
    ``POST {id}/asignar/``. ``PUT`` no está permitido.
    """

    permission_classes = [IsAuthenticated, TienePermisoProduccion]
    serializer_class = PasoProduccionSerializer
    queryset = PasoProduccion.objects.all()
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_permissions(self):
        """Asigna el permiso RBAC según la acción de la petición."""
        self.permiso_requerido = _PERMISO_POR_ACCION.get(
            self.action, PermisoProduccion.ORDEN_VER
        )
        return [IsAuthenticated(), TienePermisoProduccion()]

    def get_queryset(self):
        """Pasos activos visibles por el usuario con sus filtros."""
        params = self.request.query_params
        return _ejecutar_servicio(
            services.listar_pasos,
            self.request.user,
            orden_produccion=params.get("orden_produccion"),
            local=_local_de_peticion(self.request),
            estado=params.get("estado"),
        )

    def create(self, request, *args, **kwargs):
        """Agrega un paso a una orden abierta."""
        serializer = CrearPasoProduccionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        datos = dict(serializer.validated_data)
        orden = datos.pop("orden_produccion")
        paso = _ejecutar_servicio(
            services.agregar_paso,
            orden,
            usuario=request.user,
            **datos,
        )
        return Response(
            self.get_serializer(paso).data,
            status=status.HTTP_201_CREATED,
        )

    def partial_update(self, request, *args, **kwargs):
        """Actualiza tipo y descripción de un paso no terminado."""
        paso = self.get_object()
        serializer = ActualizarPasoProduccionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        paso = _ejecutar_servicio(
            actualizar_paso,
            paso,
            datos=serializer.validated_data,
            usuario=request.user,
        )
        return Response(self.get_serializer(paso).data)

    @action(detail=True, methods=["post"])
    def iniciar(self, request, pk=None):
        """Inicia el paso si el anterior ya terminó."""
        paso = self.get_object()
        paso = _ejecutar_servicio(
            services.iniciar_paso, paso, usuario=request.user
        )
        return Response(self.get_serializer(paso).data)

    @action(detail=True, methods=["post"])
    def terminar(self, request, pk=None):
        """Marca el paso en proceso como terminado."""
        paso = self.get_object()
        paso = _ejecutar_servicio(
            services.terminar_paso, paso, usuario=request.user
        )
        return Response(self.get_serializer(paso).data)

    @action(detail=True, methods=["post"])
    def asignar(self, request, pk=None):
        """Asigna el trabajador responsable del paso."""
        paso = self.get_object()
        serializer = AsignarTrabajadorSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        paso = _ejecutar_servicio(
            services.asignar_trabajador,
            paso,
            trabajador=serializer.validated_data["trabajador"],
            usuario=request.user,
        )
        return Response(self.get_serializer(paso).data)
