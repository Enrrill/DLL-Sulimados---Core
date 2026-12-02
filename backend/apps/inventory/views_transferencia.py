"""Vistas de API de las guías de transferencia entre locales (RF-21).

Dominio de Luis: los viewsets solo despachan a la capa de servicios y a
los serializadores; sin lógica de negocio (docs/11).
"""

from django.core.exceptions import PermissionDenied
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.core.models import Local
from backend.apps.inventory import services
from backend.apps.inventory.models import GuiaTransferencia
from backend.apps.inventory.permissions import (
    PermisoInventario,
    TienePermisoInventario,
    usuario_tiene_permiso,
)
from backend.apps.inventory.serializers.transferencia import (
    CrearGuiaSerializer,
    EditarGuiaSerializer,
    GuiaTransferenciaSerializer,
    RecibirGuiaSerializer,
    RechazarGuiaSerializer,
)


def _exigir_permiso(usuario, codigo):
    """Exige el código de permiso dado para la operación (RF-16).

    Lanza:
        PermissionDenied si el rol no posee el permiso.
    """
    if not usuario_tiene_permiso(usuario, codigo):
        raise PermissionDenied(f"Requiere el permiso {codigo}.")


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


class GuiaTransferenciaViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """Guías de transferencia con alcance multi-local y transiciones.

    Lectura: ``GET`` lista y detalle (líneas anidadas). Escritura:
    ``POST`` crear, ``PUT/PATCH`` editar solo en BORRADOR y las acciones
    ``POST despachar``, ``POST recibir`` y ``POST rechazar``. No admite
    ``DELETE``: una guía solo avanza de estado.
    """

    permission_classes = [IsAuthenticated, TienePermisoInventario]
    permiso_requerido = PermisoInventario.TRANSFERENCIA_VER
    serializer_class = GuiaTransferenciaSerializer
    filterset_fields = ["estado", "local_origen", "local_destino"]
    ordering_fields = ["creado_en", "codigo_guia"]
    http_method_names = ["get", "post", "put", "patch", "head", "options"]

    def get_serializer_class(self):
        """Elige el serializador según la operación solicitada."""
        if self.action == "create":
            return CrearGuiaSerializer
        if self.action in ("update", "partial_update"):
            return EditarGuiaSerializer
        if self.action == "recibir":
            return RecibirGuiaSerializer
        if self.action == "rechazar":
            return RechazarGuiaSerializer
        return GuiaTransferenciaSerializer

    def get_queryset(self):
        """Guías visibles por el usuario con sus filtros (RF-16/21)."""
        try:
            return services.listar_guias(
                self.request.user,
                estado=self.request.query_params.get("estado"),
                local=_local_de_peticion(self.request),
                fecha_desde=self.request.query_params.get("fecha_desde"),
                fecha_hasta=self.request.query_params.get("fecha_hasta"),
            )
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})

    def create(self, request, *args, **kwargs):
        """Crea una guía en BORRADOR con su código de seguimiento."""
        _exigir_permiso(request.user, PermisoInventario.TRANSFERENCIA_CREAR)
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        guia = self._ejecutar(lambda: serializer.save())
        return self._respuesta(
            guia, request, code=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        """Reemplaza las líneas de una guía que sigue en BORRADOR."""
        _exigir_permiso(request.user, PermisoInventario.TRANSFERENCIA_CREAR)
        guia = self.get_object()
        serializer = self.get_serializer(
            guia, data=request.data, partial=kwargs.get("partial", False)
        )
        serializer.is_valid(raise_exception=True)
        guia = self._ejecutar(lambda: serializer.save())
        return self._respuesta(guia, request)

    def partial_update(self, request, *args, **kwargs):
        """Actualización parcial de las líneas (solo en BORRADOR)."""
        kwargs["partial"] = True
        return self.update(request, *args, **kwargs)

    @action(detail=True, methods=["post"])
    def despachar(self, request, pk=None):
        """Despacha la guía: salidas en el origen y estado EN_TRANSITO."""
        _exigir_permiso(
            request.user, PermisoInventario.TRANSFERENCIA_DESPACHAR
        )
        guia = self.get_object()
        guia = self._ejecutar(
            lambda: services.despachar(guia, usuario=request.user)
        )
        return self._respuesta(guia, request)

    @action(detail=True, methods=["post"])
    def recibir(self, request, pk=None):
        """Recibe la guía: entradas en el destino y estado RECIBIDA."""
        _exigir_permiso(
            request.user, PermisoInventario.TRANSFERENCIA_RECIBIR
        )
        guia = self.get_object()
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        guia = self._ejecutar(lambda: serializer.guardar(guia))
        return self._respuesta(guia, request)

    @action(detail=True, methods=["post"])
    def rechazar(self, request, pk=None):
        """Rechaza la guía revirtiendo las salidas si estaba en tránsito."""
        _exigir_permiso(
            request.user, PermisoInventario.TRANSFERENCIA_RECHAZAR
        )
        guia = self.get_object()
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        guia = self._ejecutar(lambda: serializer.guardar(guia))
        return self._respuesta(guia, request)

    @staticmethod
    def _ejecutar(operacion):
        """Ejecuta la operación y convierte errores de servicio en 400."""
        try:
            return operacion()
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})

    @staticmethod
    def _respuesta(guia, request, code=status.HTTP_200_OK):
        """Relee la guía para reflejar las líneas ya transicionadas.

        El objeto original trae un prefetch con las líneas anteriores a la
        operación; una consulta limpia garantiza el estado recién escrito.
        """
        actualizada = GuiaTransferencia.objects.select_related(
            "local_origen", "local_destino"
        ).get(pk=guia.pk)
        return Response(
            GuiaTransferenciaSerializer(
                actualizada, context={"request": request}
            ).data,
            status=code,
        )
