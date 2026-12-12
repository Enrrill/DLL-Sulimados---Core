"""Serializadores de consumos de material (RF-32, RF-34).

Traducen datos para la API; las reglas de negocio viven en
``backend.apps.production.services.consumo``.
"""

from decimal import Decimal

from rest_framework import serializers

from backend.apps.catalog.models import UnidadMedida
from backend.apps.inventory.models import Lote, Stock
from backend.apps.production.choices import TipoConsumo
from backend.apps.production.models import ConsumoMaterial, PasoProduccion


class ConsumoMaterialSerializer(serializers.ModelSerializer):
    """Representación de lectura de un consumo de material."""

    orden_produccion = serializers.IntegerField(
        source="paso.orden_produccion_id", read_only=True
    )
    orden_paso = serializers.IntegerField(
        source="paso.orden_paso", read_only=True
    )
    lote_numero = serializers.CharField(
        source="lote.numero_lote", read_only=True, default=""
    )

    class Meta:
        model = ConsumoMaterial
        fields = [
            "id",
            "paso",
            "orden_produccion",
            "orden_paso",
            "lote",
            "lote_numero",
            "stock",
            "cantidad_consumida",
            "unidad_medida",
            "tipo",
            "motivo_desperdicio",
            "movimiento_stock_id",
            "activo",
            "creado_en",
        ]
        read_only_fields = fields


class RegistrarConsumoSerializer(serializers.Serializer):
    """Datos de entrada para ``registrar_consumo``."""

    paso = serializers.PrimaryKeyRelatedField(
        queryset=PasoProduccion.objects.filter(activo=True)
    )
    cantidad_consumida = serializers.DecimalField(
        max_digits=12,
        decimal_places=4,
        min_value=Decimal("0.0001"),
    )
    unidad_medida = serializers.PrimaryKeyRelatedField(
        queryset=UnidadMedida.objects.all()
    )
    lote = serializers.PrimaryKeyRelatedField(
        queryset=Lote.objects.filter(activo=True),
        required=False,
        allow_null=True,
    )
    stock = serializers.PrimaryKeyRelatedField(
        queryset=Stock.objects.filter(activo=True),
        required=False,
        allow_null=True,
    )
    tipo = serializers.ChoiceField(
        choices=TipoConsumo.choices, default=TipoConsumo.USO
    )
    motivo_desperdicio = serializers.CharField(
        max_length=200, required=False, allow_blank=True, default=""
    )
