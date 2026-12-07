"""Vistas de lotes: entrada, consumo, desperdicio y estados (RF-18..20, 22).

Dominio de Gaby: los viewsets solo despachan a la capa de servicios y a
los serializadores; sin lógica de negocio. Las rutas se registran en
``inventory/urls.py`` en el Hito 2 (Enrrill).
"""

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import MethodNotAllowed, NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.catalog.models import Material
from backend.apps.core.models import Local
from backend.apps.inventory import services
from backend.apps.inventory.models import Lote
from backend.apps.inventory.permissions import (
    PermisoInventario,
    TienePermisoInventario,
)
from backend.apps.inventory.serializers.lote import (
    CambiarEstadoLoteSerializer,
    ConsumoLoteSerializer,
    CrearLoteSerializer,
    DesperdicioLoteSerializer,
    EntradaLoteSerializer,
    LoteSerializer,
)
from backend.apps.inventory.serializers.stock import MovimientoStockSerializer

_PERMISO_POR_ACCION = {
    "list": PermisoInventario.LOTE_VER,
    "retrieve": PermisoInventario.LOTE_VER,
    "create": PermisoInventario.LOTE_ENTRADA,
    "entrada": PermisoInventario.LOTE_ENTRADA,
    "consumo": PermisoInventario.LOTE_CONSUMIR,
    "marcar_desperdicio": PermisoInventario.LOTE_ADMINISTRAR,
    "estado": PermisoInventario.LOTE_ADMINISTRAR,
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


def _material_de_peticion(request):
    """Resuelve el query param ``material`` a una instancia o None.

    Retorna:
        ``Material`` o None si no se envió; DRF responde 404 si no existe.
    """
    material_id = request.query_params.get("material")
    if material_id in (None, ""):
        return None
    try:
        return Material.objects.get(pk=material_id)
    except (ValueError, Material.DoesNotExist):
        raise NotFound("Material no encontrado.")


class LoteViewSet(viewsets.ModelViewSet):
    """Ciclo de vida de lotes con alcance multi-local (RF-18..20, 22).

    Filtros: ``local``, ``material``, ``estado``, ``vencimiento``.
    Acciones: ``entrada``, ``consumo``, ``marcar-desperdicio`` y
    ``estado`` (PATCH). Sin edición genérica ni borrado del lote.
    """

    permission_classes = [IsAuthenticated, TienePermisoInventario]
    serializer_class = LoteSerializer
    queryset = Lote.objects.all()
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_permissions(self):
        """Asigna el permiso RBAC según la acción de la petición."""
        self.permiso_requerido = _PERMISO_POR_ACCION.get(
            self.action, PermisoInventario.LOTE_VER
        )
        return [IsAuthenticated(), TienePermisoInventario()]

    def get_queryset(self):
        """Lotes visibles por el usuario con sus filtros (RF-16/18)."""
        try:
            return services.listar_lotes(
                self.request.user,
                local=_local_de_peticion(self.request),
                material=_material_de_peticion(self.request),
                estado=self.request.query_params.get("estado"),
                vencimiento=self.request.query_params.get("vencimiento"),
            )
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})

    def create(self, request, *args, **kwargs):
        """Crea un lote con su entrada trazable (RF-18)."""
        serializer = CrearLoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            lote = services.crear_lote(
                usuario=request.user, **serializer.validated_data
            )
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})
        lote.refresh_from_db()
        return Response(
            LoteSerializer(lote).data, status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        """Sin edición genérica del lote; use las acciones del contrato."""
        raise MethodNotAllowed(request.method)

    def partial_update(self, request, *args, **kwargs):
        """Sin edición genérica del lote; use ``PATCH .../estado/``."""
        raise MethodNotAllowed(request.method)

    @action(detail=True, methods=["post"])
    def entrada(self, request, pk=None):
        """Suma una entrada al lote existente (RF-18)."""
        lote = self.get_object()
        serializer = EntradaLoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            lote = services.entrada_lote(
                lote, usuario=request.user, **serializer.validated_data
            )
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})
        return Response(LoteSerializer(lote).data)

    @action(detail=True, methods=["post"])
    def consumo(self, request, pk=None):
        """Descuenta del lote la cantidad consumida (RF-19)."""
        lote = self.get_object()
        serializer = ConsumoLoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            movimiento = services.consumir_lote(
                lote, usuario=request.user, **serializer.validated_data
            )
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})
        return Response(
            MovimientoStockSerializer(movimiento).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"], url_path="marcar-desperdicio")
    def marcar_desperdicio(self, request, pk=None):
        """Consolida el lote en desperdicio con su motivo (RF-20)."""
        lote = self.get_object()
        serializer = DesperdicioLoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            lote = services.marcar_desperdicio(
                lote, usuario=request.user, **serializer.validated_data
            )
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})
        return Response(LoteSerializer(lote).data)

    @action(detail=True, methods=["patch"])
    def estado(self, request, pk=None):
        """Cambia el estado híbrido del lote (RF-22)."""
        lote = self.get_object()
        serializer = CambiarEstadoLoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            lote = services.cambiar_estado_lote(
                lote, usuario=request.user, **serializer.validated_data
            )
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})
        return Response(LoteSerializer(lote).data)
