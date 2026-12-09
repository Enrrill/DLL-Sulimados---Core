"""Vistas de valorización, niveles mínimos y alertas (RF-23, RF-24).

Dominio de Pablo: los viewsets solo despachan a la capa de servicios y
a los serializadores; sin lógica de negocio. El registro de las rutas
en ``urls.py`` lo hace Enrrill en el Hito 2:

* ``niveles-minimos/`` → ``NivelMinimoViewSet``
* ``alertas-stock/`` → ``AlertaStockViewSet``
* ``valorizacion/`` → ``ValorizacionViewSet``
"""

from django.core.exceptions import PermissionDenied
from rest_framework import mixins, status, viewsets
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.catalog.models import Material
from backend.apps.core.models import Local
from backend.apps.core.permissions import es_global
from backend.apps.inventory import services
from backend.apps.inventory.permissions import (
    PermisoInventario,
    TienePermisoInventario,
    acceso_local_permitido,
    locales_operables,
)
from backend.apps.inventory.serializers.valorizacion import (
    AlertaStockSerializer,
    NivelMinimoActualizarSerializer,
    NivelMinimoCrearSerializer,
    NivelMinimoSerializer,
    ValorizacionSerializer,
)
from backend.apps.inventory.services import valorizacion as dominio


def _objeto_de_peticion(request, parametro, modelo, etiqueta):
    """Resuelve un query param a una instancia del modelo o None.

    Retorna:
        Instancia o None si no se envió; DRF responde 404 si no existe.
    """
    valor = request.query_params.get(parametro)
    if valor in (None, ""):
        return None
    try:
        return modelo.objects.get(pk=valor)
    except (ValueError, modelo.DoesNotExist):
        raise NotFound(f"{etiqueta} no encontrado.")


def _local_con_alcance(request):
    """Local pedido o, si no es global, el local propio del usuario.

    Lanza:
        PermissionDenied (django) si pide un local fuera de su alcance.
    """
    local = _objeto_de_peticion(request, "local", Local, "Local")
    usuario = request.user
    if local is not None:
        if not acceso_local_permitido(usuario, local):
            raise PermissionDenied("No tiene acceso a ese local.")
        return local
    if es_global(usuario):
        return None
    if usuario.local_id is None:
        raise PermissionDenied("El usuario no tiene un local asignado.")
    return usuario.local


class NivelMinimoViewSet(viewsets.ModelViewSet):
    """Niveles mínimos por local con alcance multi-local (RF-24).

    Lectura con ``inventory.stock.ver``; alta, cambio y baja con
    ``inventory.nivel_minimo.administrar``. La baja es lógica.
    Filtros: ``local``, ``material``, ``producto``.
    """

    permission_classes = [IsAuthenticated, TienePermisoInventario]
    serializer_class = NivelMinimoSerializer
    filterset_fields = ["material", "producto"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        """Asigna el permiso requerido según la acción."""
        if self.action in ("create", "partial_update", "destroy"):
            self.permiso_requerido = PermisoInventario.NIVEL_MINIMO_ADMIN
        else:
            self.permiso_requerido = PermisoInventario.STOCK_VER
        return super().get_permissions()

    def get_queryset(self):
        """Niveles activos visibles por el usuario (RF-24)."""
        return services.listar_niveles_minimos(
            self.request.user,
            local=_objeto_de_peticion(self.request, "local", Local, "Local"),
        )

    def create(self, request, *args, **kwargs):
        """Crea el nivel mínimo de un material o producto en un local."""
        entrada = NivelMinimoCrearSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        try:
            nivel = dominio.crear_nivel_minimo(
                request.user, **entrada.validated_data
            )
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})
        return Response(
            NivelMinimoSerializer(nivel).data, status=status.HTTP_201_CREATED
        )

    def partial_update(self, request, *args, **kwargs):
        """Cambia el umbral ``cantidad_minima_alerta`` de un nivel."""
        entrada = NivelMinimoActualizarSerializer(data=request.data)
        entrada.is_valid(raise_exception=True)
        try:
            nivel = dominio.actualizar_nivel_minimo(
                request.user, self.get_object(), **entrada.validated_data
            )
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})
        return Response(NivelMinimoSerializer(nivel).data)

    def destroy(self, request, *args, **kwargs):
        """Desactiva el nivel mínimo (borrado lógico)."""
        dominio.eliminar_nivel_minimo(request.user, self.get_object())
        return Response(status=status.HTTP_204_NO_CONTENT)


class AlertaStockViewSet(viewsets.ViewSet):
    """Materiales y productos por debajo de su mínimo, por local (RF-24).

    Sin ``local``: un usuario global ve todos los locales y las alertas
    del mínimo global; el resto ve solo su local.
    """

    permission_classes = [IsAuthenticated, TienePermisoInventario]
    permiso_requerido = PermisoInventario.STOCK_VER

    def list(self, request):
        """Lista las alertas de reposición visibles por el usuario."""
        alertas = services.verificar_niveles_minimos(
            local=_local_con_alcance(request)
        )
        return Response(AlertaStockSerializer(alertas, many=True).data)


class ValorizacionViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Costo promedio y valor del inventario por material y local (RF-23).

    Filtros: ``local``, ``material``. Respuesta paginada; montos en USD.
    """

    permission_classes = [IsAuthenticated, TienePermisoInventario]
    permiso_requerido = PermisoInventario.VALORIZACION_VER
    serializer_class = ValorizacionSerializer
    filter_backends = []

    def get_queryset(self):
        """Filas de valorización dentro del alcance del usuario."""
        try:
            return dominio.detalle_valorizacion(
                material=_objeto_de_peticion(
                    self.request, "material", Material, "Material"
                ),
                local=_local_con_alcance(self.request),
                locales=locales_operables(self.request.user),
            )
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})
