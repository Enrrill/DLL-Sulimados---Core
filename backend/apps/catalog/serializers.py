"""Serializadores del catálogo maestro (RF-10, RF-17).

Los campos de lectura mantienen el contrato que ya consumía el frontend
(`categoria_nombre`, `unidad_codigo`, `subcategoria_nombre`, etc.) y los
campos de escritura permiten el CRUD del catálogo.

Las restricciones únicas del modelo se validan contra los registros
**activos**; así una entidad dada de baja puede volver a crearse sin chocar
con el índice de la base de datos (ver ``catalog.services.crear``).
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


def _validar_unico(modelo, filtros, instancia, mensaje):
    """Lanza ``ValidationError`` si ya hay un registro activo con esos valores."""
    consulta = modelo.objects.filter(activo=True, **filtros)
    if instancia is not None:
        consulta = consulta.exclude(pk=instancia.pk)
    if consulta.exists():
        raise serializers.ValidationError({"non_field_errors": [mensaje]})


class CategoriaSerializer(serializers.ModelSerializer):
    """Categorías del catálogo agrupadas por dominio."""

    class Meta:
        model = Categoria
        fields = ["id", "nombre", "tipo", "activo"]
        validators = []

    def validate(self, attrs):
        attrs = super().validate(attrs)
        _validar_unico(
            Categoria,
            {
                "nombre": attrs.get("nombre", getattr(self.instance, "nombre", None)),
                "tipo": attrs.get("tipo", getattr(self.instance, "tipo", None)),
            },
            self.instance,
            "Ya existe una categoría con ese nombre y tipo.",
        )
        return attrs


class SubcategoriaSerializer(serializers.ModelSerializer):
    """Subcategorías con su categoría."""

    categoria_nombre = serializers.CharField(
        source="categoria.nombre", read_only=True
    )

    class Meta:
        model = Subcategoria
        fields = ["id", "categoria", "categoria_nombre", "nombre", "activo"]
        validators = []

    def validate(self, attrs):
        attrs = super().validate(attrs)
        _validar_unico(
            Subcategoria,
            {
                "categoria": attrs.get(
                    "categoria", getattr(self.instance, "categoria", None)
                ),
                "nombre": attrs.get(
                    "nombre", getattr(self.instance, "nombre", None)
                ),
            },
            self.instance,
            "Ya existe una subcategoría con ese nombre en la categoría.",
        )
        return attrs


class UnidadMedidaSerializer(serializers.ModelSerializer):
    """Unidades de medida oficiales."""

    class Meta:
        model = UnidadMedida
        fields = ["id", "codigo", "nombre", "permite_decimales", "activo"]
        validators = []
        extra_kwargs = {"codigo": {"validators": []}}

    def validate_codigo(self, value):
        """Valida el código contra las unidades activas."""
        consulta = UnidadMedida.objects.filter(activo=True, codigo=value)
        if self.instance is not None:
            consulta = consulta.exclude(pk=self.instance.pk)
        if consulta.exists():
            raise serializers.ValidationError(
                "Ya existe una unidad de medida con ese código."
            )
        return value


class TallaSerializer(serializers.ModelSerializer):
    """Tallas con su orden de presentación."""

    class Meta:
        model = Talla
        fields = ["id", "codigo", "nombre", "orden", "activo"]
        validators = []
        extra_kwargs = {"codigo": {"validators": []}}

    def validate_codigo(self, value):
        """Valida el código contra las tallas activas."""
        consulta = Talla.objects.filter(activo=True, codigo=value)
        if self.instance is not None:
            consulta = consulta.exclude(pk=self.instance.pk)
        if consulta.exists():
            raise serializers.ValidationError(
                "Ya existe una talla con ese código."
            )
        return value


class MaterialSerializer(serializers.ModelSerializer):
    """Materia prima con categoría y unidad de medida."""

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
            "activo",
        ]
        extra_kwargs = {
            "codigo": {"validators": []},
            "stock_minimo_global": {"min_value": 0},
        }
        validators = []

    def validate_codigo(self, value):
        """Valida el código contra los materiales activos."""
        consulta = Material.objects.filter(activo=True, codigo=value)
        if self.instance is not None:
            consulta = consulta.exclude(pk=self.instance.pk)
        if consulta.exists():
            raise serializers.ValidationError(
                "Ya existe un material con ese código."
            )
        return value


class ProductoSerializer(serializers.ModelSerializer):
    """Producto con su subcategoría y la categoría raíz resuelta."""

    categoria = serializers.SerializerMethodField()
    categoria_nombre = serializers.SerializerMethodField()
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
            "categoria",
            "categoria_nombre",
            "tipo",
            "activo",
        ]
        validators = []
        extra_kwargs = {"codigo": {"validators": []}}

    def get_categoria(self, obj):
        """Id de la categoría raíz (vía subcategoría)."""
        return obj.subcategoria.categoria_id if obj.subcategoria_id else None

    def get_categoria_nombre(self, obj):
        """Nombre de la categoría raíz; la UI lo muestra como \"Categoría\"."""
        return (
            obj.subcategoria.categoria.nombre
            if obj.subcategoria_id
            else None
        )

    def validate_codigo(self, value):
        """Valida el código contra los productos activos."""
        consulta = Producto.objects.filter(activo=True, codigo=value)
        if self.instance is not None:
            consulta = consulta.exclude(pk=self.instance.pk)
        if consulta.exists():
            raise serializers.ValidationError(
                "Ya existe un producto con ese código."
            )
        return value


class VarianteProductoSerializer(serializers.ModelSerializer):
    """Variante stockeable con producto y talla."""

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
            "activo",
        ]
        validators = []
        extra_kwargs = {"sku": {"validators": []}}

    def validate(self, attrs):
        attrs = super().validate(attrs)

        producto = attrs.get(
            "producto", getattr(self.instance, "producto", None)
        )
        talla = attrs.get("talla", getattr(self.instance, "talla", None))
        sku = attrs.get("sku", getattr(self.instance, "sku", None))

        consulta = VarianteProducto.objects.filter(activo=True, sku=sku)
        if self.instance is not None:
            consulta = consulta.exclude(pk=self.instance.pk)
        if consulta.exists():
            raise serializers.ValidationError(
                {"sku": ["Ya existe una variante con ese SKU."]}
            )

        if producto is not None and talla is not None:
            consulta = VarianteProducto.objects.filter(
                activo=True, producto=producto, talla=talla
            )
            if self.instance is not None:
                consulta = consulta.exclude(pk=self.instance.pk)
            if consulta.exists():
                raise serializers.ValidationError(
                    {
                        "talla": [
                            "Ese producto ya tiene una variante con esa talla."
                        ]
                    }
                )

        return attrs


class ServicioSerializer(serializers.ModelSerializer):
    """Servicio ofrecido por el negocio."""

    unidad_codigo = serializers.CharField(
        source="unidad_medida.codigo", read_only=True, default=None
    )

    class Meta:
        model = Servicio
        fields = [
            "id",
            "nombre",
            "descripcion",
            "unidad_medida",
            "unidad_codigo",
            "activo",
        ]
        validators = []
