"""Vistas de operaciones de máquina (RF-33).

Los viewsets solo despachan a la capa de servicios y a los serializadores;
no contienen lógica de negocio. El registro de rutas en
``production/urls.py`` corresponde al Hito 2.
"""

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from rest_framework import mixins, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.production import services
from backend.apps.production.models import OperacionMaquina
from backend.apps.production.permissions import (
    PermisoProduccion,
    TienePermisoProduccion,
)
from backend.apps.production.serializers.operacion import (
    OperacionMaquinaSerializer,
    RegistrarOperacionSerializer,
)

_PERMISO_POR_ACCION = {
    "list": PermisoProduccion.MAQUINA_VER,
    "retrieve": PermisoProduccion.MAQUINA_VER,
    "create": PermisoProduccion.OPERACION_REGISTRAR,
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


class OperacionMaquinaViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    """Operaciones de máquina con scope multi-local (RF-33).

    Filtros: ``paso``, ``orden_produccion``, ``maquina``, ``operador``,
    ``resultado``. Las operaciones son historial: no se editan ni borran.
    """

    permission_classes = [IsAuthenticated, TienePermisoProduccion]
    serializer_class = OperacionMaquinaSerializer
    queryset = OperacionMaquina.objects.all()

    def get_permissions(self):
        """Asigna el permiso RBAC según la acción de la petición."""
        self.permiso_requerido = _PERMISO_POR_ACCION.get(
            self.action, PermisoProduccion.MAQUINA_VER
        )
        return [IsAuthenticated(), TienePermisoProduccion()]

    def get_queryset(self):
        """Operaciones activas visibles por el usuario con sus filtros."""
        params = self.request.query_params
        return _ejecutar_servicio(
            services.listar_operaciones,
            self.request.user,
            paso=params.get("paso"),
            orden_produccion=params.get("orden_produccion"),
            maquina=params.get("maquina"),
            operador=params.get("operador"),
            resultado=params.get("resultado"),
        )

    def create(self, request, *args, **kwargs):
        """Registra una operación y suma horas a la máquina."""
        serializer = RegistrarOperacionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        datos = dict(serializer.validated_data)
        paso = datos.pop("paso")
        operacion = _ejecutar_servicio(
            services.registrar_operacion,
            paso,
            usuario=request.user,
            **datos,
        )
        return Response(
            self.get_serializer(operacion).data,
            status=status.HTTP_201_CREATED,
        )
