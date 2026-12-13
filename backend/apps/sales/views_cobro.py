"""Vistas de API para el dominio cobros de ventas (RF-42).

Lectura: ``sales.cobro.ver``. Registro: ``sales.cobro.registrar``.
Anulación: ``sales.cobro.anular``. Las vistas solo despachan a la capa de
servicios; no contienen lógica de negocio.
"""

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.sales import services
from backend.apps.sales.models import Cobro, PedidoVenta
from backend.apps.sales.permissions import (
    PermisoVentas,
    TienePermisoVentas,
    acceso_local_permitido,
)
from backend.apps.sales.serializers.cobro import (
    CobroSerializer,
    CrearCobroSerializer,
    SaldoPedidoSerializer,
)

_PERMISO_POR_ACCION = {
    "list": PermisoVentas.COBRO_VER,
    "retrieve": PermisoVentas.COBRO_VER,
    "saldo": PermisoVentas.COBRO_VER,
    "create": PermisoVentas.COBRO_REGISTRAR,
    "anular": PermisoVentas.COBRO_ANULAR,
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


def _pedido_de_peticion(request, *, obligatorio=False):
    """Resuelve el query param ``pedido`` a una instancia ``PedidoVenta``.

    Recibe:
        request: Petición HTTP que porta el query param ``pedido``.
        obligatorio: True en la acción ``saldo``; False cuando solo es un
            filtro opcional del listado.

    Retorna:
        Instancia ``PedidoVenta`` o ``None`` si no se envió el parámetro.

    Lanza:
        ValidationError si es obligatorio y no se envió.
        NotFound si el identificador no corresponde a ningún pedido.
    """
    pedido_id = request.query_params.get("pedido")
    if pedido_id in (None, ""):
        if obligatorio:
            raise ValidationError({"detail": "Debe indicar el pedido."})
        return None
    try:
        return PedidoVenta.objects.select_related("cliente", "local").get(pk=pedido_id)
    except (ValueError, PedidoVenta.DoesNotExist):
        raise NotFound("Pedido no encontrado.")


class CobroViewSet(viewsets.ModelViewSet):
    """Cobros multi-moneda con saldo por pedido (RF-42).

    Filtros: ``pedido``, ``moneda``, ``metodo``, ``fecha_desde`` y
    ``fecha_hasta``. Acciones: ``saldo`` (resumen financiero en USD) y
    ``anular`` (baja lógica que restaura el saldo).

    Los cobros no se editan ni se borran: ``http_method_names`` bloquea
    PATCH y DELETE, que responden 405.
    """

    permission_classes = [IsAuthenticated, TienePermisoVentas]
    serializer_class = CobroSerializer
    queryset = Cobro.objects.all()
    http_method_names = ["get", "post", "head", "options"]

    def get_permissions(self):
        """Asigna el permiso RBAC según la acción de la petición."""
        self.permiso_requerido = _PERMISO_POR_ACCION.get(
            self.action, PermisoVentas.COBRO_VER
        )
        return [IsAuthenticated(), TienePermisoVentas()]

    def get_queryset(self):
        """Cobros visibles por el alcance del usuario con sus filtros."""
        params = self.request.query_params
        return _ejecutar_servicio(
            services.listar_cobros,
            self.request.user,
            pedido_venta=_pedido_de_peticion(self.request),
            moneda=params.get("moneda"),
            metodo=params.get("metodo"),
            fecha_desde=params.get("fecha_desde"),
            fecha_hasta=params.get("fecha_hasta"),
        )

    def create(self, request, *args, **kwargs):
        """Registra un cobro parcial o total sobre un pedido (RF-42)."""
        serializer = CrearCobroSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        datos = serializer.validated_data

        cobro = _ejecutar_servicio(
            services.registrar_cobro,
            datos["pedido"],
            monto=datos["monto"],
            moneda=datos["moneda"],
            metodo=datos["metodo"],
            referencia=datos.get("referencia", ""),
            tasa_aplicada=datos.get("tasa_aplicada"),
            usuario=request.user,
        )
        return Response(
            self.get_serializer(cobro).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def anular(self, request, pk=None):
        """Anula lógicamente un cobro y restaura el saldo (RF-42)."""
        cobro = self.get_object()
        cobro = _ejecutar_servicio(services.anular_cobro, cobro, usuario=request.user)
        return Response(self.get_serializer(cobro).data)

    @action(detail=False, methods=["get"], url_path="saldo")
    def saldo(self, request):
        """Resumen financiero en USD de un pedido (RF-42).

        Uso: ``GET /api/v1/sales/cobros/saldo/?pedido={id}``
        """
        pedido = _pedido_de_peticion(request, obligatorio=True)
        if not acceso_local_permitido(request.user, pedido.local):
            raise PermissionDenied("Sin acceso al local del pedido.")
        resumen = _ejecutar_servicio(services.saldo_pedido, pedido)
        datos = {"pedido": pedido.pk, "codigo": pedido.codigo, **resumen}
        return Response(SaldoPedidoSerializer(datos).data)
