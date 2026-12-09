"""Vistas del parque de máquinas (RF-33).

Los viewsets solo despachan a la capa de servicios y a los serializadores;
no contienen lógica de negocio. El registro de rutas en
``production/urls.py`` corresponde al Hito 2.
"""

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.core.models import Local
from backend.apps.production import services
from backend.apps.production.models import Maquina
from backend.apps.production.permissions import (
    PermisoProduccion,
    TienePermisoProduccion,
)
from backend.apps.production.serializers.maquina import (
    ActualizarMaquinaSerializer,
    CambiarEstadoMaquinaSerializer,
    CrearMaquinaSerializer,
    MaquinaSerializer,
)

_PERMISO_POR_ACCION = {
    "list": PermisoProduccion.MAQUINA_VER,
    "retrieve": PermisoProduccion.MAQUINA_VER,
    "create": PermisoProduccion.MAQUINA_ADMIN,
    "partial_update": PermisoProduccion.MAQUINA_ADMIN,
    "destroy": PermisoProduccion.MAQUINA_ADMIN,
    "estado": PermisoProduccion.MAQUINA_ADMIN,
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


class MaquinaViewSet(viewsets.ModelViewSet):
    """Máquinas por local con scope multi-local (RF-33).

    Filtros: ``local``, ``tipo``, ``estado``, ``search``.
    Acción: ``PATCH {id}/estado/``. ``DELETE`` hace baja lógica.
    """

    permission_classes = [IsAuthenticated, TienePermisoProduccion]
    serializer_class = MaquinaSerializer
    queryset = Maquina.objects.all()
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        """Asigna el permiso RBAC según la acción de la petición."""
        self.permiso_requerido = _PERMISO_POR_ACCION.get(
            self.action, PermisoProduccion.MAQUINA_VER
        )
        return [IsAuthenticated(), TienePermisoProduccion()]

    def get_queryset(self):
        """Máquinas activas visibles por el usuario con sus filtros."""
        return _ejecutar_servicio(
            services.listar_maquinas,
            self.request.user,
            local=_local_de_peticion(self.request),
            tipo=self.request.query_params.get("tipo"),
            estado=self.request.query_params.get("estado"),
            search=self.request.query_params.get("search"),
        )

    def create(self, request, *args, **kwargs):
        """Registra una máquina en un local operable por el usuario."""
        serializer = CrearMaquinaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        maquina = _ejecutar_servicio(
            services.crear_maquina,
            request.user,
            **serializer.validated_data,
        )
        return Response(
            self.get_serializer(maquina).data,
            status=status.HTTP_201_CREATED,
        )

    def partial_update(self, request, *args, **kwargs):
        """Actualiza código, nombre, local o tipo de la máquina."""
        maquina = self.get_object()
        serializer = ActualizarMaquinaSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        maquina = _ejecutar_servicio(
            services.actualizar_maquina,
            maquina,
            datos=serializer.validated_data,
            usuario=request.user,
        )
        return Response(self.get_serializer(maquina).data)

    def destroy(self, request, *args, **kwargs):
        """Da de baja lógica la máquina (``activo=False``)."""
        maquina = self.get_object()
        _ejecutar_servicio(services.desactivar_maquina, maquina, usuario=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["patch"])
    def estado(self, request, pk=None):
        """Cambia el estado operativo de la máquina."""
        maquina = self.get_object()
        serializer = CambiarEstadoMaquinaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        maquina = _ejecutar_servicio(
            services.cambiar_estado_maquina,
            maquina,
            estado=serializer.validated_data["estado"],
            usuario=request.user,
        )
        return Response(self.get_serializer(maquina).data)
