"""Vistas de API para el dominio clientes de ventas (RF-36).

Lectura: rol con ``sales.cliente.ver``. Escritura: ``sales.cliente.administrar``.
Las vistas delegan en ``sales.services.cliente`` (capa de servicios).

El registro de rutas en ``sales/urls.py`` corresponde al Hito 2 (Enrrill);
los tests montan su propio router con ``@override_settings``.
"""

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.sales import services
from backend.apps.sales.models import Cliente
from backend.apps.sales.permissions import PermisoVentas, TienePermisoVentas
from backend.apps.sales.serializers.cliente import (
    ActualizarClienteSerializer,
    ClienteSerializer,
    CrearClienteSerializer,
)
from backend.apps.sales.serializers.pedido import PedidoVentaSerializer

_PERMISO_POR_ACCION = {
    "list": PermisoVentas.CLIENTE_VER,
    "retrieve": PermisoVentas.CLIENTE_VER,
    "pedidos": PermisoVentas.CLIENTE_VER,
    "create": PermisoVentas.CLIENTE_ADMIN,
    "update": PermisoVentas.CLIENTE_ADMIN,
    "partial_update": PermisoVentas.CLIENTE_ADMIN,
    "destroy": PermisoVentas.CLIENTE_ADMIN,
}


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


def _con_rif_de_peticion(request):
    """Interpreta el query param ``con_rif`` como booleano u omisión.

    Retorna:
        True, False o None si el parámetro no se envió.
    """
    valor = request.query_params.get("con_rif")
    if valor in (None, ""):
        return None
    return str(valor).strip().lower() in ("1", "true", "yes", "si")


class ClienteViewSet(viewsets.ModelViewSet):
    """Clientes con baja lógica e historial de pedidos (RF-36).

    Filtros: ``search`` y ``con_rif``.
    Acción: ``pedidos`` (historial con alcance multi-local).
    """

    permission_classes = [IsAuthenticated, TienePermisoVentas]
    serializer_class = ClienteSerializer
    queryset = Cliente.objects.all()
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        """Asigna el permiso RBAC según la acción de la petición."""
        self.permiso_requerido = _PERMISO_POR_ACCION.get(
            self.action, PermisoVentas.CLIENTE_VER
        )
        return [IsAuthenticated(), TienePermisoVentas()]

    def get_queryset(self):
        """Clientes activos con búsqueda y filtro de RIF (RF-36)."""
        return _ejecutar_servicio(
            services.listar_clientes,
            self.request.user,
            search=self.request.query_params.get("search"),
            con_rif=_con_rif_de_peticion(self.request),
        )

    def retrieve(self, request, *args, **kwargs):
        """Detalle de un cliente activo."""
        cliente = self.get_object()
        cliente = _ejecutar_servicio(services.obtener_cliente, request.user, cliente.pk)
        return Response(self.get_serializer(cliente).data)

    def create(self, request, *args, **kwargs):
        """Crea un cliente o reactiva uno dado de baja con el mismo RIF."""
        serializer = CrearClienteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        cliente = _ejecutar_servicio(
            services.crear_cliente,
            request.user,
            **serializer.validated_data,
        )
        return Response(
            self.get_serializer(cliente).data,
            status=status.HTTP_201_CREATED,
        )

    def update(self, request, *args, **kwargs):
        """Actualiza un cliente completo (PUT)."""
        return self._actualizar(request, partial=False)

    def partial_update(self, request, *args, **kwargs):
        """Actualiza parcialmente un cliente (PATCH)."""
        return self._actualizar(request, partial=True)

    def _actualizar(self, request, *, partial):
        """Despacha la actualización a la capa de servicios."""
        cliente = self.get_object()
        serializer = ActualizarClienteSerializer(data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        cliente = _ejecutar_servicio(
            services.actualizar_cliente,
            cliente,
            datos=serializer.validated_data,
            usuario=request.user,
        )
        return Response(self.get_serializer(cliente).data)

    def perform_destroy(self, instance):
        """Aplica baja lógica en lugar de eliminar la fila (RF-36)."""
        _ejecutar_servicio(
            services.desactivar_cliente,
            instance,
            usuario=self.request.user,
        )

    @action(detail=True, methods=["get"], url_path="pedidos")
    def pedidos(self, request, pk=None):
        """Historial de pedidos del cliente con alcance multi-local (RF-36)."""
        cliente = self.get_object()
        pedidos = _ejecutar_servicio(
            services.historial_pedidos_cliente, request.user, cliente
        )
        return Response(PedidoVentaSerializer(pedidos, many=True).data)
