"""Vistas de API para el módulo catálogo (RF-10, RF-17).

Lectura: cualquier rol con ``catalog.solo_lectura`` (todos los roles del
sistema). Escritura: solo ``admin`` y ``gerente``.

Las vistas son delgadas: delegan en ``catalog.services`` el borrado lógico y
la reactivación, y en los serializadores la validación de datos.
"""

from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from backend.apps.catalog import services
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
from backend.apps.catalog.serializers import (
    CategoriaSerializer,
    MaterialSerializer,
    ProductoSerializer,
    ServicioSerializer,
    SubcategoriaSerializer,
    TallaSerializer,
    UnidadMedidaSerializer,
    VarianteProductoSerializer,
)
from backend.apps.core.permissions import EsAdministradorOGerente
from backend.apps.inventory.permissions import (
    PermisoInventario,
    TienePermisoInventario,
)


class CatalogoViewSet(viewsets.ModelViewSet):
    """Base del CRUD del catálogo.

    - ``list``/``retrieve``: lectura para todos los roles.
    - ``create``/``update``/``partial_update``/``destroy``: solo
      ``admin``/``gerente``.
    - ``destroy`` es lógico (``activo=False``).
    """

    permission_classes = [IsAuthenticated, TienePermisoInventario]
    permiso_requerido = PermisoInventario.CATALOGO_LECTURA
    http_method_names = [
        "get",
        "post",
        "put",
        "patch",
        "delete",
        "head",
        "options",
    ]

    def get_permissions(self):
        """Despacha el permiso según la acción solicitada."""
        if self.action in ("list", "retrieve"):
            return [IsAuthenticated(), TienePermisoInventario()]
        return [EsAdministradorOGerente()]

    def perform_create(self, serializer):
        """Crea la entidad o reactiva una existente dada de baja."""
        services.crear(serializer)

    def perform_destroy(self, instance):
        """Aplica borrado lógico en vez de eliminar la fila."""
        services.dar_de_baja(instance)


class CategoriaViewSet(CatalogoViewSet):
    """Categorías del catálogo (filtro por ``tipo``)."""

    queryset = Categoria.objects.filter(activo=True)
    serializer_class = CategoriaSerializer
    filterset_fields = ["tipo"]
    search_fields = ["nombre"]
    ordering_fields = ["nombre", "tipo"]


class SubcategoriaViewSet(CatalogoViewSet):
    """Subcategorías del catálogo (filtro por ``categoria``)."""

    queryset = Subcategoria.objects.filter(activo=True).select_related(
        "categoria"
    )
    serializer_class = SubcategoriaSerializer
    filterset_fields = ["categoria"]
    search_fields = ["nombre", "categoria__nombre"]
    ordering_fields = ["nombre"]


class UnidadMedidaViewSet(CatalogoViewSet):
    """Unidades de medida oficiales."""

    queryset = UnidadMedida.objects.filter(activo=True)
    serializer_class = UnidadMedidaSerializer
    search_fields = ["codigo", "nombre"]
    ordering_fields = ["codigo", "nombre"]


class TallaViewSet(CatalogoViewSet):
    """Tallas del catálogo."""

    queryset = Talla.objects.filter(activo=True)
    serializer_class = TallaSerializer
    search_fields = ["codigo", "nombre"]
    ordering_fields = ["orden", "codigo"]


class MaterialViewSet(CatalogoViewSet):
    """Materiales de catálogo (vista de materia prima, RF-17)."""

    queryset = Material.objects.filter(activo=True).select_related(
        "categoria", "unidad_medida"
    )
    serializer_class = MaterialSerializer
    filterset_fields = ["categoria", "unidad_medida", "es_continuo"]
    search_fields = ["codigo", "nombre"]
    ordering_fields = ["codigo", "nombre"]


class ProductoViewSet(CatalogoViewSet):
    """Productos del catálogo (vista de productos, RF-17)."""

    queryset = Producto.objects.filter(activo=True).select_related(
        "subcategoria", "subcategoria__categoria"
    )
    serializer_class = ProductoSerializer
    filterset_fields = ["subcategoria", "tipo"]
    search_fields = ["codigo", "nombre"]
    ordering_fields = ["codigo", "nombre"]


class VarianteProductoViewSet(CatalogoViewSet):
    """Variantes stockeables de producto."""

    queryset = VarianteProducto.objects.filter(
        activo=True, producto__activo=True
    ).select_related("producto", "talla")
    serializer_class = VarianteProductoSerializer
    filterset_fields = ["producto", "talla"]
    search_fields = ["sku", "codigo_barras", "color"]
    ordering_fields = ["sku"]


class ServicioViewSet(CatalogoViewSet):
    """Servicios del catálogo."""

    queryset = Servicio.objects.filter(activo=True).select_related(
        "unidad_medida"
    )
    serializer_class = ServicioSerializer
    search_fields = ["nombre"]
    ordering_fields = ["nombre"]
