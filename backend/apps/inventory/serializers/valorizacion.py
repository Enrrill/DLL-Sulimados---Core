"""Serializadores de valorización y niveles mínimos (RF-23, RF-24).

Dominio de Pablo: `NivelMinimoSerializer`, `AlertaStockSerializer` y
`ValorizacionSerializer`. Solo traducen datos; la lógica vive en
``services/valorizacion.py``.
"""

from rest_framework import serializers

from backend.apps.catalog.models import Material, Producto
from backend.apps.core.models import Local
from backend.apps.inventory.models import NivelMinimo


class NivelMinimoSerializer(serializers.ModelSerializer):
    """Lectura de un nivel mínimo con los nombres de su local e ítem."""

    local_codigo = serializers.CharField(source="local.codigo", read_only=True)
    item = serializers.SerializerMethodField()

    class Meta:
        model = NivelMinimo
        fields = [
            "id",
            "local",
            "local_codigo",
            "material",
            "producto",
            "item",
            "cantidad_minima_alerta",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = fields

    def get_item(self, obj):
        """Nombre legible del material o producto del nivel."""
        return str(obj.material if obj.material_id else obj.producto)


class NivelMinimoCrearSerializer(serializers.Serializer):
    """Datos de entrada para crear un nivel mínimo (material XOR producto)."""

    local = serializers.PrimaryKeyRelatedField(queryset=Local.objects.all())
    material = serializers.PrimaryKeyRelatedField(
        queryset=Material.objects.all(), required=False, allow_null=True
    )
    producto = serializers.PrimaryKeyRelatedField(
        queryset=Producto.objects.all(), required=False, allow_null=True
    )
    cantidad_minima_alerta = serializers.DecimalField(
        max_digits=12, decimal_places=4
    )


class NivelMinimoActualizarSerializer(serializers.Serializer):
    """Datos de entrada para cambiar el umbral de un nivel mínimo."""

    cantidad_minima_alerta = serializers.DecimalField(
        max_digits=12, decimal_places=4
    )


class AlertaStockSerializer(serializers.Serializer):
    """Alerta de reposición: ítem por debajo de su mínimo (RF-24)."""

    alcance = serializers.CharField()
    local = serializers.SerializerMethodField()
    tipo_item = serializers.CharField()
    item_id = serializers.IntegerField()
    item = serializers.CharField()
    cantidad_disponible = serializers.DecimalField(
        max_digits=12, decimal_places=4
    )
    cantidad_minima = serializers.DecimalField(max_digits=12, decimal_places=4)

    def get_local(self, obj):
        """Código del local de la alerta (None en alertas globales)."""
        return obj["local"].codigo if obj["local"] else None


class ValorizacionSerializer(serializers.Serializer):
    """Costo promedio y valor total de un material en un local (RF-23)."""

    local = serializers.CharField(source="local.codigo")
    material_id = serializers.IntegerField(source="material.id")
    material = serializers.CharField(source="material.nombre")
    cantidad_disponible = serializers.DecimalField(
        max_digits=12, decimal_places=4
    )
    costo_promedio = serializers.DecimalField(max_digits=14, decimal_places=2)
    valor_total = serializers.DecimalField(max_digits=18, decimal_places=2)
    moneda = serializers.CharField()
