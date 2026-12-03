"""Vistas de stock, movimientos y catálogo (RF-16 y RF-17).

Dominio de Enrrill: los viewsets solo despachan a la capa de servicios
y a los serializadores; sin lógica de negocio.
"""

from django.core.exceptions import PermissionDenied
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from backend.apps.catalog.models import (
    Categoria,
    Material,
    Producto,
    Servicio,
    Subcategoria,
    Talla,
    UnidadMedida,
    VarianteProducto,
)
from backend.apps.core.models import Local
from backend.apps.inventory import services
from backend.apps.inventory.models import MovimientoStock
from backend.apps.inventory.permissions import (
    PermisoInventario,
    TienePermisoInventario,
    locales_operables,
    usuario_tiene_permiso,
)
from backend.apps.inventory.serializers.catalogo import (
    CategoriaSerializer,
    MaterialSerializer,
    ProductoSerializer,
    ServicioSerializer,
    SubcategoriaSerializer,
    TallaSerializer,
    UnidadMedidaSerializer,
    VarianteProductoSerializer,
)
from backend.apps.inventory.serializers.stock import (
    MovimientoStockSerializer,
    StockSerializer,
)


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


class StockViewSet(viewsets.ReadOnlyModelViewSet):
    """Stock por local con scope multi-local y consolidado (RF-16/17).

    Filtros: ``local``, ``tipo`` (material|producto), ``search``,
    ``material``, ``variante``. Acción ``consolidado`` solo global.
    """

    permission_classes = [IsAuthenticated, TienePermisoInventario]
    permiso_requerido = PermisoInventario.STOCK_VER
    serializer_class = StockSerializer
    filterset_fields = ["material", "variante"]
    ordering_fields = ["cantidad_disponible", "actualizado_en"]

    def get_queryset(self):
        """Stock visible por el usuario según su alcance (RF-16)."""
        try:
            return services.listar_stock(
                self.request.user,
                local=_local_de_peticion(self.request),
                tipo=self.request.query_params.get("tipo"),
                search=self.request.query_params.get("search"),
            )
        except ValueError as exc:
            raise ValidationError({"detail": str(exc)})

    @action(detail=False, methods=["get"])
    def consolidado(self, request):
        """Stock consolidado de todos los locales (RF-16, solo global)."""
        if not usuario_tiene_permiso(
            request.user, PermisoInventario.STOCK_CONSOLIDADO
        ):
            raise PermissionDenied(
                "Requiere el permiso inventory.stock.consolidado."
            )
        return Response(services.consolidado_global(request.user))


class MovimientoStockViewSet(viewsets.ReadOnlyModelViewSet):
    """Historial de movimientos de stock con scope local (RF-16).

    Filtros: ``local``, ``tipo`` (ENTRADA|SALIDA|TRANSFERENCIA).
    """

    permission_classes = [IsAuthenticated, TienePermisoInventario]
    permiso_requerido = PermisoInventario.MOVIMIENTO_VER
    serializer_class = MovimientoStockSerializer
    filterset_fields = ["local", "tipo"]
    ordering_fields = ["creado_en"]

    def get_queryset(self):
        """Movimientos de los locales operables por el usuario."""
        return MovimientoStock.objects.filter(
            local__in=locales_operables(self.request.user), activo=True
        ).select_related(
            "local", "material", "variante", "variante__producto"
        )


class CatalogoLecturaViewSet(viewsets.ReadOnlyModelViewSet):
    """Base de los viewsets de solo lectura del catálogo (RF-17).

    Los métodos de escritura responden 405; el permiso es
    ``catalog.solo_lectura``.
    """

    permission_classes = [IsAuthenticated, TienePermisoInventario]
    permiso_requerido = PermisoInventario.CATALOGO_LECTURA
    http_method_names = ["get", "head", "options"]


class CategoriaViewSet(CatalogoLecturaViewSet):
    """Categorías del catálogo (filtro por ``tipo``)."""

    queryset = Categoria.objects.filter(activo=True)
    serializer_class = CategoriaSerializer
    filterset_fields = ["tipo"]
    search_fields = ["nombre"]


class SubcategoriaViewSet(CatalogoLecturaViewSet):
    """Subcategorías del catálogo (filtro por ``categoria``)."""

    queryset = Subcategoria.objects.filter(activo=True)
    serializer_class = SubcategoriaSerializer
    filterset_fields = ["categoria"]
    search_fields = ["nombre"]


class UnidadMedidaViewSet(CatalogoLecturaViewSet):
    """Unidades de medida oficiales."""

    queryset = UnidadMedida.objects.filter(activo=True)
    serializer_class = UnidadMedidaSerializer
    search_fields = ["codigo", "nombre"]


class TallaViewSet(CatalogoLecturaViewSet):
    """Tallas del catálogo."""

    queryset = Talla.objects.filter(activo=True)
    serializer_class = TallaSerializer
    search_fields = ["codigo", "nombre"]


class MaterialViewSet(CatalogoLecturaViewSet):
    """Materiales de catálogo (vista de materia prima, RF-17)."""

    queryset = Material.objects.filter(activo=True).select_related(
        "categoria", "unidad_medida"
    )
    serializer_class = MaterialSerializer
    filterset_fields = ["categoria", "unidad_medida", "es_continuo"]
    search_fields = ["codigo", "nombre"]


class ProductoViewSet(CatalogoLecturaViewSet):
    """Productos del catálogo (vista de productos, RF-17)."""

    queryset = Producto.objects.filter(activo=True).select_related(
        "subcategoria"
    )
    serializer_class = ProductoSerializer
    filterset_fields = ["subcategoria", "tipo"]
    search_fields = ["codigo", "nombre"]


class VarianteProductoViewSet(CatalogoLecturaViewSet):
    """Variantes stockeables de producto."""

    queryset = VarianteProducto.objects.filter(
        activo=True, producto__activo=True
    ).select_related("producto", "talla")
    serializer_class = VarianteProductoSerializer
    filterset_fields = ["producto", "talla"]
    search_fields = ["sku", "codigo_barras", "color"]


class ServicioViewSet(CatalogoLecturaViewSet):
    """Servicios del catálogo."""

    queryset = Servicio.objects.filter(activo=True).select_related(
        "unidad_medida"
    )
    serializer_class = ServicioSerializer
    search_fields = ["nombre"]
