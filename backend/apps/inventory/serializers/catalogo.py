"""Serializadores de solo lectura del catálogo (RF-17).

Dominio de Enrrill: exponen las entidades de ``catalog`` que las dos
vistas del módulo (productos y materia prima) necesitan consultar.
"""

from rest_framework import serializers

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


class CategoriaSerializer(serializers.ModelSerializer):
    """Solo lectura de categorías del catálogo."""

    class Meta:
        model = Categoria
        fields = ["id", "nombre", "tipo"]
        read_only_fields = fields


class SubcategoriaSerializer(serializers.ModelSerializer):
    """Solo lectura de subcategorías con su categoría."""

    categoria_nombre = serializers.CharField(
        source="categoria.nombre", read_only=True
    )

    class Meta:
        model = Subcategoria
        fields = ["id", "categoria", "categoria_nombre", "nombre"]
        read_only_fields = fields


class UnidadMedidaSerializer(serializers.ModelSerializer):
    """Solo lectura de unidades de medida oficiales."""

    class Meta:
        model = UnidadMedida
        fields = ["id", "codigo", "nombre", "permite_decimales"]
        read_only_fields = fields


class TallaSerializer(serializers.ModelSerializer):
    """Solo lectura de tallas con su orden de presentación."""

    class Meta:
        model = Talla
        fields = ["id", "codigo", "nombre", "orden"]
        read_only_fields = fields


class MaterialSerializer(serializers.ModelSerializer):
    """Solo lectura de materiales con categoría y unidad de medida."""

    categoria_nombre = serializers.CharField(
        source="categoria.nombre", read_only=True
    )
    unidad_codigo = serializers.CharField(
        source="unidad_medida.codigo", read_only=True
    )

    class Meta:
        model = Material
        fields = [
            "id",
            "codigo",
            "nombre",
            "categoria",
            "categoria_nombre",
            "unidad_medida",
            "unidad_codigo",
            "es_continuo",
            "stock_minimo_global",
        ]
        read_only_fields = fields


class ProductoSerializer(serializers.ModelSerializer):
    """Solo lectura de productos con su subcategoría."""

    subcategoria_nombre = serializers.CharField(
        source="subcategoria.nombre",
        read_only=True,
        default=None,
    )

    class Meta:
        model = Producto
        fields = [
            "id",
            "codigo",
            "nombre",
            "descripcion",
            "subcategoria",
            "subcategoria_nombre",
            "tipo",
        ]
        read_only_fields = fields


class VarianteProductoSerializer(serializers.ModelSerializer):
    """Solo lectura de variantes stockeables con producto y talla."""

    producto_nombre = serializers.CharField(
        source="producto.nombre", read_only=True
    )
    talla_codigo = serializers.CharField(
        source="talla.codigo", read_only=True, default=None
    )

    class Meta:
        model = VarianteProducto
        fields = [
            "id",
            "producto",
            "producto_nombre",
            "talla",
            "talla_codigo",
            "color",
            "sku",
            "codigo_barras",
        ]
        read_only_fields = fields


class ServicioSerializer(serializers.ModelSerializer):
    """Solo lectura de servicios con su unidad de medida."""

    class Meta:
        model = Servicio
        fields = ["id", "nombre", "descripcion", "unidad_medida"]
        read_only_fields = fields
