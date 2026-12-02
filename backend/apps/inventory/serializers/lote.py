"""Serializadores de lotes: entrada, consumo y estados (RF-18..20, 22).

Dominio de Gaby: `LoteSerializer`, `EntradaLoteSerializer`,
`ConsumoLoteSerializer` y `CambiarEstadoLoteSerializer`.
"""

from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers

from backend.apps.catalog.models import Material
from backend.apps.core.models import Local
from backend.apps.inventory.choices import EstadoLote, Moneda
from backend.apps.inventory.models import Lote
from backend.apps.inventory.services.lote import ORIGENES_LOTE


class LoteSerializer(serializers.ModelSerializer):
    """Representación de un lote con su material y su vencimiento."""

    local_codigo = serializers.CharField(
        source="local.codigo", read_only=True
    )
    material_codigo = serializers.CharField(
        source="material.codigo", read_only=True
    )
    material_nombre = serializers.CharField(
        source="material.nombre", read_only=True
    )
    es_continuo = serializers.BooleanField(
        source="material.es_continuo", read_only=True
    )
    es_vencido = serializers.SerializerMethodField()

    class Meta:
        model = Lote
        fields = [
            "id",
            "material",
            "material_codigo",
            "material_nombre",
            "es_continuo",
            "local",
            "local_codigo",
            "numero_lote",
            "longitud_inicial",
            "longitud_actual",
            "costo_unitario",
            "moneda",
            "fecha_ingreso",
            "fecha_vencimiento",
            "es_vencido",
            "estado",
            "motivo_desperdicio",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = [
            "id",
            "fecha_ingreso",
            "creado_en",
            "actualizado_en",
        ]

    def get_es_vencido(self, obj):
        """True si la fecha de vencimiento ya pasó (RF-19)."""
        return bool(
            obj.fecha_vencimiento
            and obj.fecha_vencimiento < timezone.localdate()
        )


class CrearLoteSerializer(serializers.Serializer):
    """Datos de creación de un lote con su entrada (RF-18)."""

    material = serializers.PrimaryKeyRelatedField(
        queryset=Material.objects.all()
    )
    local = serializers.PrimaryKeyRelatedField(queryset=Local.objects.all())
    numero_lote = serializers.CharField(max_length=30)
    cantidad = serializers.DecimalField(
        max_digits=12, decimal_places=4, min_value=Decimal("0.0001")
    )
    costo_unitario = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0")
    )
    moneda = serializers.ChoiceField(choices=Moneda.choices, default="USD")
    fecha_vencimiento = serializers.DateField(
        required=False, allow_null=True
    )
    origen = serializers.ChoiceField(
        choices=[(o, o.title()) for o in ORIGENES_LOTE],
        default="DIRECTA",
    )


class EntradaLoteSerializer(serializers.Serializer):
    """Datos de una entrada a un lote existente (RF-18)."""

    cantidad = serializers.DecimalField(
        max_digits=12, decimal_places=4, min_value=Decimal("0.0001")
    )
    referencia = serializers.CharField(
        max_length=100, required=False, allow_blank=True, default=""
    )
    origen = serializers.ChoiceField(
        choices=[(o, o.title()) for o in ORIGENES_LOTE],
        default="DIRECTA",
    )


class ConsumoLoteSerializer(serializers.Serializer):
    """Datos de consumo por medición de un lote (RF-19)."""

    cantidad = serializers.DecimalField(
        max_digits=12, decimal_places=4, min_value=Decimal("0.0001")
    )
    referencia = serializers.CharField(
        max_length=100, required=False, allow_blank=True, default=""
    )


class DesperdicioLoteSerializer(serializers.Serializer):
    """Datos para consolidar el desperdicio de un lote (RF-20)."""

    motivo = serializers.CharField(max_length=1000, allow_blank=False)
    cantidad = serializers.DecimalField(
        max_digits=12,
        decimal_places=4,
        min_value=Decimal("0.0001"),
        required=False,
        allow_null=True,
    )


class CambiarEstadoLoteSerializer(serializers.Serializer):
    """Datos para cambiar el estado híbrido de un lote (RF-22)."""

    estado = serializers.ChoiceField(choices=EstadoLote.choices)
