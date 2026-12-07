"""URLs de la API para el módulo catálogo.

Prefijo global: ``/api/v1/catalog/`` (ver ``backend/config/urls.py``).

Lectura para todos los roles; escritura solo ``admin``/``gerente`` (RF-10).
"""

from rest_framework.routers import DefaultRouter

from backend.apps.catalog.views import (
    CategoriaViewSet,
    MaterialViewSet,
    ProductoViewSet,
    ServicioViewSet,
    SubcategoriaViewSet,
    TallaViewSet,
    UnidadMedidaViewSet,
    VarianteProductoViewSet,
)

router = DefaultRouter()
router.register(r"categorias", CategoriaViewSet, basename="catalog-categoria")
router.register(
    r"subcategorias", SubcategoriaViewSet, basename="catalog-subcategoria"
)
router.register(
    r"unidades-medida", UnidadMedidaViewSet, basename="catalog-unidad-medida"
)
router.register(r"tallas", TallaViewSet, basename="catalog-talla")
router.register(r"materiales", MaterialViewSet, basename="catalog-material")
router.register(r"productos", ProductoViewSet, basename="catalog-producto")
router.register(
    r"variantes", VarianteProductoViewSet, basename="catalog-variante"
)
router.register(r"servicios", ServicioViewSet, basename="catalog-servicio")

urlpatterns = router.urls
