"""Serializadores de órdenes de producción (RF-30, RF-35).

Traducen datos para la API; las reglas de negocio viven en
``backend.apps.production.services.orden``.
"""

from decimal import Decimal

from rest_framework import serializers

from backend.apps.catalog.models import VarianteProducto
from backend.apps.core.models import Local
from backend.apps.production.choices import Moneda
from backend.apps.production.models import OrdenProduccion
from backend.apps.production.serializers.paso import CrearPasoAnidadoSerializer


class OrdenProduccionSerializer(serializers.ModelSerializer):
    """Representación de lectura de una orden de producción."""

    variante_sku = serializers.CharField(source="variante.sku", read_only=True)
    variante_nombre = serializers.CharField(
        source="variante.producto.nombre", read_only=True
    )
    local_origen_codigo = serializers.CharField(
        source="local_origen.codigo", read_only=True
    )

    class Meta:
        model = OrdenProduccion
        fields = [
            "id",
            "codigo",
            "pedido_venta_id",
            "variante",
            "variante_sku",
            "variante_nombre",
            "cantidad",
            "local_origen",
            "local_origen_codigo",
            "estado",
            "fecha_limite",
            "moneda",
            "costo_materiales",
            "costo_horas",
            "costo_total",
            "fecha_cierre",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = fields


class CrearOrdenProduccionSerializer(serializers.Serializer):
    """Datos de entrada para ``crear_orden``."""

    variante = serializers.PrimaryKeyRelatedField(
        queryset=VarianteProducto.objects.filter(activo=True)
    )
    cantidad = serializers.DecimalField(
        max_digits=12,
        decimal_places=4,
        min_value=Decimal("0.0001"),
    )
    local_origen = serializers.PrimaryKeyRelatedField(
        queryset=Local.objects.all()
    )
    pedido_venta_id = serializers.IntegerField(
        required=False, allow_null=True, min_value=1
    )
    fecha_limite = serializers.DateField(required=False, allow_null=True)
    pasos = CrearPasoAnidadoSerializer(many=True, required=False)


class ActualizarOrdenProduccionSerializer(serializers.Serializer):
    """Datos editables para ``actualizar_orden``."""

    fecha_limite = serializers.DateField(required=False, allow_null=True)


class CerrarOrdenProduccionSerializer(serializers.Serializer):
    """Datos de entrada para ``cerrar_orden``."""

    moneda = serializers.ChoiceField(
        choices=Moneda.choices, default=Moneda.USD
    )
    tarifa_hora = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        min_value=Decimal("0"),
        required=False,
        allow_null=True,
    )


class AnularOrdenProduccionSerializer(serializers.Serializer):
    """Datos de entrada para ``anular_orden``."""

    motivo = serializers.CharField(
        max_length=200, required=False, allow_blank=True, default=""
    )
