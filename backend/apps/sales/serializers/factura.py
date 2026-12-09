"""Serializadores de facturación propia y notas de entrega (RF-40, RF-41, RF-43).

Traducen datos para la API; las reglas de negocio viven en
``backend.apps.sales.services.factura``.
"""

from rest_framework import serializers

from backend.apps.sales.choices import TipoFactura
from backend.apps.sales.models import Factura, PedidoVenta


class FacturaSerializer(serializers.ModelSerializer):
    """Representación de lectura de una factura propia o fiscal."""

    pedido_codigo = serializers.CharField(source="pedido_venta.codigo", read_only=True)
    cliente_nombre = serializers.CharField(
        source="pedido_venta.cliente.nombre", read_only=True
    )
    local_codigo = serializers.CharField(source="local.codigo", read_only=True)
    emitida_por_usuario = serializers.CharField(
        source="emitida_por.nombre_usuario", read_only=True
    )

    class Meta:
        model = Factura
        fields = [
            "id",
            "pedido_venta",
            "pedido_codigo",
            "cliente_nombre",
            "local",
            "local_codigo",
            "numero",
            "anio",
            "tipo",
            "estado",
            "total",
            "moneda",
            "fecha_emision",
            "motivo_anulacion",
            "emitida_por",
            "emitida_por_usuario",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = fields


class EmitirFacturaSerializer(serializers.Serializer):
    """Datos para emitir una factura a partir de un pedido (RF-40)."""

    pedido = serializers.PrimaryKeyRelatedField(
        queryset=PedidoVenta.objects.filter(activo=True)
    )
    tipo = serializers.ChoiceField(
        choices=TipoFactura.choices,
        default=TipoFactura.PROPIA,
        required=False,
    )


class FacturarPedidoSerializer(serializers.Serializer):
    """Datos opcionales al facturar directamente desde ``pedidos/{id}/facturar/``."""

    tipo = serializers.ChoiceField(
        choices=TipoFactura.choices,
        default=TipoFactura.PROPIA,
        required=False,
    )


class AnularFacturaSerializer(serializers.Serializer):
    """Datos de anulación de una factura con justificación obligatoria (RF-43)."""

    motivo = serializers.CharField(max_length=200, allow_blank=False)
