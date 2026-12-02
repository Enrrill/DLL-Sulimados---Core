"""Serializadores de stock y movimientos (RF-16, RF-17).

Dominio de Enrrill: traducen los datos; sin lógica de negocio.
"""

from rest_framework import serializers

from backend.apps.inventory.models import MovimientoStock, Stock


class StockSerializer(serializers.ModelSerializer):
    """Representación de un saldo de stock con su ítem resuelto (XOR)."""

    local_codigo = serializers.CharField(
        source="local.codigo", read_only=True
    )
    tipo_item = serializers.SerializerMethodField()
    item_codigo = serializers.SerializerMethodField()
    item_nombre = serializers.SerializerMethodField()

    class Meta:
        model = Stock
        fields = [
            "id",
            "local",
            "local_codigo",
            "tipo_item",
            "material",
            "variante",
            "item_codigo",
            "item_nombre",
            "cantidad_disponible",
            "cantidad_reservada",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = [
            "id",
            "creado_en",
            "actualizado_en",
        ]

    def get_tipo_item(self, obj):
        """Devuelve ``material`` o ``producto`` según el ítem del saldo."""
        return "material" if obj.material_id else "producto"

    def get_item_codigo(self, obj):
        """Código del ítem: ``Material.codigo`` o ``VarianteProducto.sku``."""
        if obj.material_id:
            return obj.material.codigo
        return obj.variante.sku

    def get_item_nombre(self, obj):
        """Nombre legible del ítem (material o producto de la variante)."""
        if obj.material_id:
            return obj.material.nombre
        return obj.variante.producto.nombre


class MovimientoStockSerializer(serializers.ModelSerializer):
    """Representación de un movimiento de stock con su ítem y local."""

    local_codigo = serializers.CharField(
        source="local.codigo", read_only=True
    )
    tipo_item = serializers.SerializerMethodField()
    item_codigo = serializers.SerializerMethodField()
    item_nombre = serializers.SerializerMethodField()

    class Meta:
        model = MovimientoStock
        fields = [
            "id",
            "tipo",
            "local",
            "local_codigo",
            "tipo_item",
            "material",
            "variante",
            "item_codigo",
            "item_nombre",
            "cantidad",
            "referencia",
            "creado_en",
        ]
        read_only_fields = fields

    def get_tipo_item(self, obj):
        """Devuelve ``material``, ``producto`` o None (legado)."""
        if obj.material_id:
            return "material"
        if obj.variante_id:
            return "producto"
        return None

    def get_item_codigo(self, obj):
        """Código del ítem movido, o cadena vacía en movimientos legados."""
        if obj.material_id:
            return obj.material.codigo
        if obj.variante_id:
            return obj.variante.sku
        return ""

    def get_item_nombre(self, obj):
        """Nombre del ítem movido, o cadena vacía en movimientos legados."""
        if obj.material_id:
            return obj.material.nombre
        if obj.variante_id:
            return obj.variante.producto.nombre
        return ""
