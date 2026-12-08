"""Vistas de pedidos de venta y su máquina de estados (RF-37..39, RF-43).

Los viewsets solo despachan a la capa de servicios y a los serializadores;
no contienen lógica de negocio. El registro de rutas en ``sales/urls.py``
corresponde al Hito 2.
"""

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import (
    NotFound,
    PermissionDenied,
    ValidationError,
)
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.core.models import Local
from backend.apps.sales import services
from backend.apps.sales.choices import TipoFactura
from backend.apps.sales.models import Cliente, PedidoVenta
from backend.apps.sales.permissions import (
    PermisoVentas,
    TienePermisoVentas,
)
from backend.apps.sales.serializers.factura import (
    FacturarPedidoSerializer,
    FacturaSerializer,
)
from backend.apps.sales.serializers.pedido import (
    ActualizarPedidoSerializer,
    AnularPedidoSerializer,
    CrearPedidoSerializer,
    PedidoVentaSerializer,
)

_PERMISO_POR_ACCION = {
    "list": PermisoVentas.PEDIDO_VER,
    "retrieve": PermisoVentas.PEDIDO_VER,
    "create": PermisoVentas.PEDIDO_CREAR,
    "update": PermisoVentas.PEDIDO_CREAR,
    "partial_update": PermisoVentas.PEDIDO_CREAR,
    "confirmar": PermisoVentas.PEDIDO_CREAR,
    "enviar_produccion": PermisoVentas.PEDIDO_CREAR,
    "marcar_listo": PermisoVentas.PEDIDO_CREAR,
    "entregar": PermisoVentas.PEDIDO_CREAR,
    "anular": PermisoVentas.PEDIDO_ANULAR,
    "facturar": PermisoVentas.FACTURA_EMITIR,
    "nota_entrega": PermisoVentas.PEDIDO_VER,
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


def _cliente_de_peticion(request):
    """Resuelve el query param ``cliente`` a una instancia o None.

    Retorna:
        ``Cliente`` o None si no se envió; DRF responde 404 si no existe.
    """
    cliente_id = request.query_params.get("cliente")
    if cliente_id in (None, ""):
        return None
    try:
        return Cliente.objects.get(pk=cliente_id)
    except (ValueError, Cliente.DoesNotExist):
        raise NotFound("Cliente no encontrado.")


def _ejecutar_servicio(funcion, *args, **kwargs):
    """Ejecuta un servicio traduciendo sus errores a respuestas DRF.

    Recibe:
        funcion: Función de la capa de servicios.
        *args, **kwargs: Argumentos de la función.

    Retorna:
        El resultado del servicio.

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


class PedidoViewSet(viewsets.ModelViewSet):
    """Pedidos de venta con scope multi-local y transiciones (RF-37..39).

    Filtros: ``local``, ``vista``, ``estado``, ``cliente``, ``search``.
    Acciones: ``confirmar``, ``enviar-produccion``, ``marcar-listo``,
    ``entregar`` y ``anular``.
    """

    permission_classes = [IsAuthenticated, TienePermisoVentas]
    serializer_class = PedidoVentaSerializer
    queryset = PedidoVenta.objects.all()
    http_method_names = ["get", "post", "patch", "head", "options"]

    def get_permissions(self):
        """Asigna el permiso RBAC según la acción de la petición."""
        self.permiso_requerido = _PERMISO_POR_ACCION.get(
            self.action, PermisoVentas.PEDIDO_VER
        )
        return [IsAuthenticated(), TienePermisoVentas()]

    def get_queryset(self):
        """Pedidos visibles por el usuario con sus filtros (RF-38)."""
        return _ejecutar_servicio(
            services.listar_pedidos,
            self.request.user,
            local=_local_de_peticion(self.request),
            vista=self.request.query_params.get("vista"),
            estado=self.request.query_params.get("estado"),
            cliente=_cliente_de_peticion(self.request),
            search=self.request.query_params.get("search"),
        )

    def retrieve(self, request, *args, **kwargs):
        """Detalle del pedido con líneas, cobros y facturas precargadas."""
        pedido = self.get_object()
        pedido = _ejecutar_servicio(services.obtener_pedido, request.user, pedido.pk)
        return Response(self.get_serializer(pedido).data)

    def create(self, request, *args, **kwargs):
        """Crea un pedido en estado ``COTIZADO`` con sus líneas."""
        serializer = CrearPedidoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        pedido = _ejecutar_servicio(
            services.crear_pedido,
            request.user,
            **serializer.validated_data,
        )
        pedido = _ejecutar_servicio(services.obtener_pedido, request.user, pedido.pk)
        return Response(
            self.get_serializer(pedido).data,
            status=status.HTTP_201_CREATED,
        )

    def update(self, request, *args, **kwargs):
        """Actualiza el pedido; solo ``PATCH`` está habilitado."""
        return self._actualizar(request, partial=False)

    def partial_update(self, request, *args, **kwargs):
        """Actualiza parcialmente cabecera o líneas del pedido."""
        return self._actualizar(request, partial=True)

    def _actualizar(self, request, *, partial):
        """Despacha la actualización a la capa de servicios."""
        pedido = self.get_object()
        serializer = ActualizarPedidoSerializer(data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        pedido = _ejecutar_servicio(
            services.actualizar_pedido,
            pedido,
            datos=serializer.validated_data,
            usuario=request.user,
        )
        pedido = _ejecutar_servicio(services.obtener_pedido, request.user, pedido.pk)
        return Response(self.get_serializer(pedido).data)

    @action(detail=True, methods=["post"])
    def confirmar(self, request, pk=None):
        """Pasa el pedido de ``COTIZADO`` a ``CONFIRMADO``."""
        pedido = self.get_object()
        pedido = _ejecutar_servicio(
            services.confirmar_pedido, pedido, usuario=request.user
        )
        pedido = _ejecutar_servicio(services.obtener_pedido, request.user, pedido.pk)
        return Response(self.get_serializer(pedido).data)

    @action(
        detail=True,
        methods=["post"],
        url_path="enviar-produccion",
    )
    def enviar_produccion(self, request, pk=None):
        """Pasa el pedido de ``CONFIRMADO`` a ``EN_PRODUCCION``."""
        pedido = self.get_object()
        pedido = _ejecutar_servicio(
            services.enviar_a_produccion, pedido, usuario=request.user
        )
        pedido = _ejecutar_servicio(services.obtener_pedido, request.user, pedido.pk)
        return Response(self.get_serializer(pedido).data)

    @action(detail=True, methods=["post"], url_path="marcar-listo")
    def marcar_listo(self, request, pk=None):
        """Marca el pedido como ``LISTO``."""
        pedido = self.get_object()
        pedido = _ejecutar_servicio(
            services.marcar_pedido_listo, pedido, usuario=request.user
        )
        pedido = _ejecutar_servicio(services.obtener_pedido, request.user, pedido.pk)
        return Response(self.get_serializer(pedido).data)

    @action(detail=True, methods=["post"])
    def entregar(self, request, pk=None):
        """Pasa el pedido de ``LISTO`` a ``ENTREGADO``."""
        pedido = self.get_object()
        pedido = _ejecutar_servicio(
            services.marcar_entregado, pedido, usuario=request.user
        )
        pedido = _ejecutar_servicio(services.obtener_pedido, request.user, pedido.pk)
        return Response(self.get_serializer(pedido).data)

    @action(detail=True, methods=["post"])
    def anular(self, request, pk=None):
        """Anula el pedido con motivo obligatorio (RF-43)."""
        pedido = self.get_object()
        serializer = AnularPedidoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        pedido = _ejecutar_servicio(
            services.anular_pedido,
            pedido,
            motivo=serializer.validated_data["motivo"],
            usuario=request.user,
        )
        pedido = _ejecutar_servicio(services.obtener_pedido, request.user, pedido.pk)
        return Response(self.get_serializer(pedido).data)

    @action(detail=True, methods=["post"])
    def facturar(self, request, pk=None):
        """Emite la factura del pedido y descuenta stock del local (RF-40)."""
        pedido = self.get_object()
        serializer = FacturarPedidoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        factura = _ejecutar_servicio(
            services.emitir_factura,
            pedido,
            usuario=request.user,
            tipo=serializer.validated_data.get("tipo", TipoFactura.PROPIA),
        )
        factura = _ejecutar_servicio(services.obtener_factura, request.user, factura.pk)
        return Response(
            FacturaSerializer(factura).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["get"], url_path="nota-entrega")
    def nota_entrega(self, request, pk=None):
        """Devuelve la estructura de nota de entrega física (RF-41)."""
        pedido = self.get_object()
        datos = _ejecutar_servicio(
            services.datos_nota_entrega, pedido, usuario=request.user
        )
        return Response(datos)
