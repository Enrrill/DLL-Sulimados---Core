"""Vistas de órdenes de producción (RF-30, RF-35).

Los viewsets solo despachan a la capa de servicios y a los serializadores;
no contienen lógica de negocio.
"""

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.core.models import Local
from backend.apps.production import services
from backend.apps.production.models import OrdenProduccion
from backend.apps.production.permissions import (
    PermisoProduccion,
    TienePermisoProduccion,
)
from backend.apps.production.serializers.orden import (
    ActualizarOrdenProduccionSerializer,
    AnularOrdenProduccionSerializer,
    CerrarOrdenProduccionSerializer,
    CrearOrdenProduccionSerializer,
    OrdenProduccionSerializer,
)
from backend.apps.production.services.orden import actualizar_orden

_PERMISO_POR_ACCION = {
    "list": PermisoProduccion.ORDEN_VER,
    "retrieve": PermisoProduccion.ORDEN_VER,
    "create": PermisoProduccion.ORDEN_CREAR,
    "partial_update": PermisoProduccion.ORDEN_CREAR,
    "iniciar": PermisoProduccion.ORDEN_CREAR,
    "cerrar": PermisoProduccion.ORDEN_CERRAR,
    "anular": PermisoProduccion.ORDEN_ANULAR,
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


class OrdenProduccionViewSet(viewsets.ModelViewSet):
    """Órdenes de producción con scope multi-local (RF-30, RF-35).

    Filtros: ``local``, ``estado``, ``pedido_venta_id``, ``search``.
    Acciones: ``POST {id}/iniciar/``, ``POST {id}/cerrar/``,
    ``POST {id}/anular/``.
    """

    permission_classes = [IsAuthenticated, TienePermisoProduccion]
    serializer_class = OrdenProduccionSerializer
    queryset = OrdenProduccion.objects.all()
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_permissions(self):
        """Asigna el permiso RBAC según la acción de la petición."""
        self.permiso_requerido = _PERMISO_POR_ACCION.get(
            self.action, PermisoProduccion.ORDEN_VER
        )
        return [IsAuthenticated(), TienePermisoProduccion()]

    def get_queryset(self):
        """Órdenes activas visibles por el usuario con sus filtros."""
        params = self.request.query_params
        return _ejecutar_servicio(
            services.listar_ordenes,
            self.request.user,
            local=_local_de_peticion(self.request),
            estado=params.get("estado"),
            pedido_venta_id=params.get("pedido_venta_id"),
            search=params.get("search"),
        )

    def create(self, request, *args, **kwargs):
        """Crea una orden directa o desde un pedido confirmado."""
        serializer = CrearOrdenProduccionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        orden = _ejecutar_servicio(
            services.crear_orden,
            request.user,
            **serializer.validated_data,
        )
        return Response(
            self.get_serializer(orden).data,
            status=status.HTTP_201_CREATED,
        )

    def partial_update(self, request, *args, **kwargs):
        """Actualiza la fecha límite de una orden abierta."""
        orden = self.get_object()
        serializer = ActualizarOrdenProduccionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        orden = _ejecutar_servicio(
            actualizar_orden,
            orden,
            datos=serializer.validated_data,
            usuario=request.user,
        )
        return Response(self.get_serializer(orden).data)

    @action(detail=True, methods=["post"])
    def iniciar(self, request, pk=None):
        """Pasa la orden de ``CREADA`` a ``EN_PRODUCCION``."""
        orden = self.get_object()
        orden = _ejecutar_servicio(
            services.iniciar_orden, orden, usuario=request.user
        )
        return Response(self.get_serializer(orden).data)

    @action(detail=True, methods=["post"])
    def cerrar(self, request, pk=None):
        """Cierra la orden, costea y ingresa el producto terminado."""
        orden = self.get_object()
        serializer = CerrarOrdenProduccionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        orden = _ejecutar_servicio(
            services.cerrar_orden,
            orden,
            usuario=request.user,
            **serializer.validated_data,
        )
        return Response(self.get_serializer(orden).data)

    @action(detail=True, methods=["post"])
    def anular(self, request, pk=None):
        """Anula una orden no terminada."""
        orden = self.get_object()
        serializer = AnularOrdenProduccionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        orden = _ejecutar_servicio(
            services.anular_orden,
            orden,
            usuario=request.user,
            **serializer.validated_data,
        )
        return Response(self.get_serializer(orden).data)
