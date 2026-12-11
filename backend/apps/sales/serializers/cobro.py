"""Serializadores del dominio cobros (RF-42).

Validan la *forma* de los datos (obligatoriedad, formato y largos); la
regla de negocio (alcance multi-local, saldo pendiente y tasa vigente)
vive en ``services/cobro.py``.
"""

from decimal import Decimal

from rest_framework import serializers

from backend.apps.core.models import TasaCambio
from backend.apps.sales.choices import MetodoCobro, Moneda
from backend.apps.sales.models import Cobro, PedidoVenta


class CobroSerializer(serializers.ModelSerializer):
    """Representación de lectura de un cobro con los datos de su pedido."""

    pedido_codigo = serializers.CharField(source="pedido_venta.codigo", read_only=True)
    local_codigo = serializers.CharField(
        source="pedido_venta.local.codigo", read_only=True
    )

    class Meta:
        model = Cobro
        fields = [
            "id",
            "pedido_venta",
            "pedido_codigo",
            "local_codigo",
            "monto",
            "moneda",
            "metodo",
            "referencia",
            "tasa_aplicada",
            "fecha",
            "anulado_en",
            "creado_en",
        ]
        read_only_fields = fields


class CrearCobroSerializer(serializers.Serializer):
    """Datos de registro de un cobro parcial o total (RF-42).

    La tasa de cambio es opcional: en ``VES`` la resuelve la capa de
    servicios con ``TasaCambio.obtener_vigente()``.
    """

    pedido = serializers.PrimaryKeyRelatedField(
        queryset=PedidoVenta.objects.filter(activo=True)
    )
    monto = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        min_value=Decimal("0.01"),
    )
    moneda = serializers.ChoiceField(choices=Moneda.choices)
    metodo = serializers.ChoiceField(choices=MetodoCobro.choices)
    referencia = serializers.CharField(required=False, allow_blank=True, max_length=100)
    tasa_aplicada = serializers.PrimaryKeyRelatedField(
        queryset=TasaCambio.objects.filter(activo=True),
        required=False,
        allow_null=True,
    )


class SaldoPedidoSerializer(serializers.Serializer):
    """Resumen financiero en USD devuelto por la acción ``saldo``."""

    pedido = serializers.IntegerField(read_only=True)
    codigo = serializers.CharField(read_only=True)
    total_usd = serializers.DecimalField(max_digits=14, decimal_places=2)
    pagado_usd = serializers.DecimalField(max_digits=14, decimal_places=2)
    saldo_pendiente_usd = serializers.DecimalField(max_digits=14, decimal_places=2)
