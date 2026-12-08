"""Vistas de facturación propia y anulación (RF-40, RF-43).

Los viewsets solo despachan a la capa de servicios y a los serializadores;
no contienen lógica de negocio. El registro de rutas en ``sales/urls.py``
corresponde al Hito 2.
"""

from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.sales import services
from backend.apps.sales.choices import TipoFactura
from backend.apps.sales.models import Factura
from backend.apps.sales.permissions import (
    PermisoVentas,
    TienePermisoVentas,
)
from backend.apps.sales.serializers.factura import (
    AnularFacturaSerializer,
    EmitirFacturaSerializer,
    FacturaSerializer,
)
from backend.apps.sales.views_pedido import (
    _ejecutar_servicio,
    _local_de_peticion,
)

_PERMISO_POR_ACCION = {
    "list": PermisoVentas.FACTURA_VER,
    "retrieve": PermisoVentas.FACTURA_VER,
    "emitir": PermisoVentas.FACTURA_EMITIR,
    "anular": PermisoVentas.FACTURA_ANULAR,
}


class FacturaViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """Facturas propias con alcance multi-local, emisión y anulación (RF-40, RF-43).

    Filtros: ``local``, ``estado``, ``tipo``, ``fecha_desde``,
    ``fecha_hasta``, ``search``.
    Acciones: ``emitir`` y ``anular``.
    """

    permission_classes = [IsAuthenticated, TienePermisoVentas]
    serializer_class = FacturaSerializer
    queryset = Factura.objects.all()
    http_method_names = ["get", "post", "head", "options"]

    def get_permissions(self):
        """Asigna el permiso RBAC según la acción de la petición."""
        self.permiso_requerido = _PERMISO_POR_ACCION.get(
            self.action, PermisoVentas.FACTURA_VER
        )
        return [IsAuthenticated(), TienePermisoVentas()]

    def get_queryset(self):
        """Facturas visibles por el usuario con sus filtros."""
        return _ejecutar_servicio(
            services.listar_facturas,
            self.request.user,
            local=_local_de_peticion(self.request),
            estado=self.request.query_params.get("estado"),
            tipo=self.request.query_params.get("tipo"),
            fecha_desde=self.request.query_params.get("fecha_desde"),
            fecha_hasta=self.request.query_params.get("fecha_hasta"),
            search=self.request.query_params.get("search"),
        )

    def retrieve(self, request, *args, **kwargs):
        """Detalle de la factura validando alcance multi-local."""
        factura = self.get_object()
        factura = _ejecutar_servicio(services.obtener_factura, request.user, factura.pk)
        return Response(self.get_serializer(factura).data)

    @action(detail=False, methods=["post"])
    def emitir(self, request):
        """Emite una factura correlativa y descuenta stock del local (RF-40)."""
        serializer = EmitirFacturaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        factura = _ejecutar_servicio(
            services.emitir_factura,
            serializer.validated_data["pedido"],
            usuario=request.user,
            tipo=serializer.validated_data.get("tipo", TipoFactura.PROPIA),
        )
        factura = _ejecutar_servicio(services.obtener_factura, request.user, factura.pk)
        return Response(
            self.get_serializer(factura).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def anular(self, request, pk=None):
        """Anula la factura con motivo obligatorio y revierte stock (RF-43)."""
        factura = self.get_object()
        serializer = AnularFacturaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        factura = _ejecutar_servicio(
            services.anular_factura,
            factura,
            motivo=serializer.validated_data["motivo"],
            usuario=request.user,
        )
        factura = _ejecutar_servicio(services.obtener_factura, request.user, factura.pk)
        return Response(self.get_serializer(factura).data)
