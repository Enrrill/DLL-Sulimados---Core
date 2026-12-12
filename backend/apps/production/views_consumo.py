"""Vistas de consumos de material (RF-32, RF-34).

Los viewsets solo despachan a la capa de servicios y a los serializadores;
no contienen lógica de negocio.
"""

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from rest_framework import mixins, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.production import services
from backend.apps.production.models import ConsumoMaterial
from backend.apps.production.permissions import (
    PermisoProduccion,
    TienePermisoProduccion,
)
from backend.apps.production.serializers.consumo import (
    ConsumoMaterialSerializer,
    RegistrarConsumoSerializer,
)

_PERMISO_POR_ACCION = {
    "list": PermisoProduccion.ORDEN_VER,
    "retrieve": PermisoProduccion.ORDEN_VER,
    "create": PermisoProduccion.CONSUMO_REGISTRAR,
}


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


class ConsumoMaterialViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    """Consumos de material con scope por local (RF-32, RF-34).

    Filtros: ``paso``, ``orden_produccion``, ``tipo``. Los consumos son
    historial: no se editan ni se borran.
    """

    permission_classes = [IsAuthenticated, TienePermisoProduccion]
    serializer_class = ConsumoMaterialSerializer
    queryset = ConsumoMaterial.objects.all()

    def get_permissions(self):
        """Asigna el permiso RBAC según la acción de la petición."""
        self.permiso_requerido = _PERMISO_POR_ACCION.get(
            self.action, PermisoProduccion.ORDEN_VER
        )
        return [IsAuthenticated(), TienePermisoProduccion()]

    def get_queryset(self):
        """Consumos activos visibles por el usuario con sus filtros."""
        params = self.request.query_params
        return _ejecutar_servicio(
            services.listar_consumos,
            self.request.user,
            paso=params.get("paso"),
            orden_produccion=params.get("orden_produccion"),
            tipo=params.get("tipo"),
        )

    def create(self, request, *args, **kwargs):
        """Registra un consumo sobre un paso en proceso."""
        serializer = RegistrarConsumoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        datos = dict(serializer.validated_data)
        paso = datos.pop("paso")
        consumo = _ejecutar_servicio(
            services.registrar_consumo,
            paso,
            usuario=request.user,
            **datos,
        )
        return Response(
            self.get_serializer(consumo).data,
            status=status.HTTP_201_CREATED,
        )
