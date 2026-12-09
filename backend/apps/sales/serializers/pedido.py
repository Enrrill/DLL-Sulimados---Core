"""Serializadores de pedidos de venta (RF-37, RF-38, RF-39, RF-43).

Traducen datos para la API; las reglas de negocio viven en
``backend.apps.sales.services.pedido``.
"""

from decimal import Decimal

from rest_framework import serializers

from backend.apps.catalog.models import (
    Material,
    Servicio,
    UnidadMedida,
    VarianteProducto,
)
from backend.apps.core.models import Local
from backend.apps.hr.models import Trabajador
from backend.apps.sales.choices import Moneda, TipoLineaPedido
from backend.apps.sales.models import Cliente, LineaPedido, PedidoVenta


class LineaPedidoSerializer(serializers.ModelSerializer):
    """Representación de lectura de una línea de pedido."""

    class Meta:
        model = LineaPedido
        fields = [
            "id",
            "tipo_linea",
            "variante",
            "servicio",
            "material",
            "unidad_medida",
            "medida_cantidad",
            "unidad_medida_medida",
            "cantidad",
            "precio_unitario",
            "moneda",
            "item_precio",
            "nota",
            "activo",
        ]
        read_only_fields = fields


class PedidoVentaSerializer(serializers.ModelSerializer):
    """Representación de lectura de un pedido con sus líneas activas."""

    lineas = serializers.SerializerMethodField()
    cliente_nombre = serializers.CharField(source="cliente.nombre", read_only=True)
    local_codigo = serializers.CharField(source="local.codigo", read_only=True)

    class Meta:
        model = PedidoVenta
        fields = [
            "id",
            "codigo",
            "cliente",
            "cliente_nombre",
            "local",
            "local_codigo",
            "estado",
            "moneda",
            "total",
            "vendedor",
            "confirmado_en",
            "fecha_compromiso",
            "motivo_anulacion",
            "activo",
            "creado_en",
            "actualizado_en",
            "lineas",
        ]
        read_only_fields = fields

    def get_lineas(self, obj):
        """Devuelve solo las líneas activas del pedido."""
        lineas = [linea for linea in obj.lineas.all() if linea.activo]
        return LineaPedidoSerializer(lineas, many=True).data


class LineaPedidoInputSerializer(serializers.Serializer):
    """Datos de entrada de una línea nueva de pedido."""

    id = serializers.IntegerField(required=False)
    tipo_linea = serializers.ChoiceField(
        choices=TipoLineaPedido.choices,
        default=TipoLineaPedido.PRODUCTO,
    )
    variante = serializers.PrimaryKeyRelatedField(
        queryset=VarianteProducto.objects.all(),
        required=False,
        allow_null=True,
    )
    servicio = serializers.PrimaryKeyRelatedField(
        queryset=Servicio.objects.all(),
        required=False,
        allow_null=True,
    )
    material = serializers.PrimaryKeyRelatedField(
        queryset=Material.objects.all(),
        required=False,
        allow_null=True,
    )
    unidad_medida = serializers.PrimaryKeyRelatedField(
        queryset=UnidadMedida.objects.all(),
        required=False,
        allow_null=True,
    )
    medida_cantidad = serializers.DecimalField(
        max_digits=12,
        decimal_places=4,
        required=False,
        allow_null=True,
    )
    unidad_medida_medida = serializers.PrimaryKeyRelatedField(
        queryset=UnidadMedida.objects.all(),
        required=False,
        allow_null=True,
    )
    cantidad = serializers.DecimalField(
        max_digits=12,
        decimal_places=4,
        min_value=Decimal("0.0001"),
    )
    precio_unitario = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        min_value=Decimal("0"),
        required=False,
        allow_null=True,
    )
    moneda = serializers.ChoiceField(choices=Moneda.choices, required=False)
    nota = serializers.CharField(
        max_length=300,
        required=False,
        allow_blank=True,
        default="",
    )


class LineaPedidoEdicionSerializer(serializers.Serializer):
    """Datos de entrada para editar o reautorizar una línea existente.

    Sin valores por defecto: el servicio distingue el reemplazo completo
    en ``COTIZADO`` del cambio de precio por ID después de confirmar.
    """

    id = serializers.IntegerField(required=False)
    tipo_linea = serializers.ChoiceField(
        choices=TipoLineaPedido.choices, required=False
    )
    variante = serializers.PrimaryKeyRelatedField(
        queryset=VarianteProducto.objects.all(),
        required=False,
        allow_null=True,
    )
    servicio = serializers.PrimaryKeyRelatedField(
        queryset=Servicio.objects.all(),
        required=False,
        allow_null=True,
    )
    material = serializers.PrimaryKeyRelatedField(
        queryset=Material.objects.all(),
        required=False,
        allow_null=True,
    )
    unidad_medida = serializers.PrimaryKeyRelatedField(
        queryset=UnidadMedida.objects.all(),
        required=False,
        allow_null=True,
    )
    medida_cantidad = serializers.DecimalField(
        max_digits=12,
        decimal_places=4,
        required=False,
        allow_null=True,
    )
    unidad_medida_medida = serializers.PrimaryKeyRelatedField(
        queryset=UnidadMedida.objects.all(),
        required=False,
        allow_null=True,
    )
    cantidad = serializers.DecimalField(
        max_digits=12,
        decimal_places=4,
        min_value=Decimal("0.0001"),
        required=False,
    )
    precio_unitario = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        min_value=Decimal("0"),
        required=False,
        allow_null=True,
    )
    moneda = serializers.ChoiceField(choices=Moneda.choices, required=False)
    nota = serializers.CharField(
        max_length=300,
        required=False,
        allow_blank=True,
    )


class CrearPedidoSerializer(serializers.Serializer):
    """Datos de creación de un pedido con sus líneas (RF-37)."""

    cliente = serializers.PrimaryKeyRelatedField(
        queryset=Cliente.objects.filter(activo=True)
    )
    local = serializers.PrimaryKeyRelatedField(queryset=Local.objects.all())
    lineas = LineaPedidoInputSerializer(many=True, allow_empty=False)
    moneda = serializers.ChoiceField(choices=Moneda.choices, default=Moneda.USD)
    vendedor = serializers.PrimaryKeyRelatedField(
        queryset=Trabajador.objects.filter(activo=True),
        required=False,
        allow_null=True,
    )
    fecha_compromiso = serializers.DateField(required=False, allow_null=True)


class ActualizarPedidoSerializer(serializers.Serializer):
    """Datos de actualización parcial de un pedido (RF-37, RF-39)."""

    cliente = serializers.PrimaryKeyRelatedField(
        queryset=Cliente.objects.filter(activo=True),
        required=False,
    )
    lineas = LineaPedidoEdicionSerializer(many=True, required=False, allow_empty=False)
    moneda = serializers.ChoiceField(choices=Moneda.choices, required=False)
    vendedor = serializers.PrimaryKeyRelatedField(
        queryset=Trabajador.objects.filter(activo=True),
        required=False,
        allow_null=True,
    )
    fecha_compromiso = serializers.DateField(required=False, allow_null=True)


class AnularPedidoSerializer(serializers.Serializer):
    """Datos de anulación de un pedido con justificación (RF-43)."""

    motivo = serializers.CharField(max_length=200, allow_blank=False)
