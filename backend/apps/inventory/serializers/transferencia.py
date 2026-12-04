"""Serializadores de guías de transferencia entre locales (RF-21).

Dominio de Luis. Traducen los datos de la API; delegan toda la lógica
de negocio en la capa de servicios (docs/11).
"""

from rest_framework import serializers

from backend.apps.catalog.models import UnidadMedida, VarianteProducto
from backend.apps.core.models import Local
from backend.apps.inventory import services
from backend.apps.inventory.models import (
    GuiaTransferencia,
    Lote,
    LineaGuiaTransferencia,
)


class LineaGuiaTransferenciaSerializer(serializers.ModelSerializer):
    """Representación de una línea con su ítem resuelto (XOR)."""

    tipo_item = serializers.SerializerMethodField()
    item_codigo = serializers.SerializerMethodField()
    item_nombre = serializers.SerializerMethodField()
    unidad_codigo = serializers.CharField(
        source="unidad_medida.codigo", read_only=True
    )
    estado_nombre = serializers.CharField(
        source="get_estado_display", read_only=True
    )

    class Meta:
        model = LineaGuiaTransferencia
        fields = [
            "id",
            "lote",
            "variante",
            "tipo_item",
            "item_codigo",
            "item_nombre",
            "cantidad",
            "cantidad_recibida",
            "unidad_medida",
            "unidad_codigo",
            "estado",
            "estado_nombre",
            "activo",
        ]
        read_only_fields = fields

    def get_tipo_item(self, obj):
        """Devuelve ``lote`` o ``producto`` según el ítem transportado."""
        return "lote" if obj.lote_id else "producto"

    def get_item_codigo(self, obj):
        """Código legible del ítem: número de lote o SKU de la variante."""
        if obj.lote_id:
            return obj.lote.numero_lote
        return obj.variante.sku

    def get_item_nombre(self, obj):
        """Nombre legible del material o del producto de la variante."""
        if obj.lote_id:
            return obj.lote.material.nombre
        return obj.variante.producto.nombre


class GuiaTransferenciaSerializer(serializers.ModelSerializer):
    """Representación de la guía con sus líneas activas anidadas."""

    local_origen_codigo = serializers.CharField(
        source="local_origen.codigo", read_only=True
    )
    local_destino_codigo = serializers.CharField(
        source="local_destino.codigo", read_only=True
    )
    estado_nombre = serializers.CharField(
        source="get_estado_display", read_only=True
    )
    lineas = serializers.SerializerMethodField()

    class Meta:
        model = GuiaTransferencia
        fields = [
            "id",
            "codigo_guia",
            "local_origen",
            "local_origen_codigo",
            "local_destino",
            "local_destino_codigo",
            "estado",
            "estado_nombre",
            "motivo_rechazo",
            "lineas",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = fields

    def get_lineas(self, obj):
        """Devuelve sólo las líneas activas, reutilizando el prefetch."""
        lineas = getattr(obj, "lineas_visibles", None)
        if lineas is None:
            lineas = obj.lineas.filter(activo=True).select_related(
                "lote",
                "lote__material",
                "variante",
                "variante__producto",
                "unidad_medida",
            )
        return LineaGuiaTransferenciaSerializer(
            lineas, many=True, context=self.context
        ).data


class CrearGuiaLineaSerializer(serializers.Serializer):
    """Datos de escritura de una línea; la validación la hace el servicio."""

    id = serializers.IntegerField(required=False)
    lote = serializers.PrimaryKeyRelatedField(
        queryset=Lote.objects.all(), required=False, allow_null=True
    )
    variante = serializers.PrimaryKeyRelatedField(
        queryset=VarianteProducto.objects.all(),
        required=False,
        allow_null=True,
    )
    cantidad = serializers.DecimalField(max_digits=12, decimal_places=4)
    unidad_medida = serializers.PrimaryKeyRelatedField(
        queryset=UnidadMedida.objects.all()
    )


class CrearGuiaSerializer(serializers.Serializer):
    """Payload de creación de una guía en BORRADOR (RF-21)."""

    local_origen = serializers.PrimaryKeyRelatedField(
        queryset=Local.objects.all()
    )
    local_destino = serializers.PrimaryKeyRelatedField(
        queryset=Local.objects.all()
    )
    lineas = CrearGuiaLineaSerializer(many=True, allow_empty=False)

    def create(self, validated_data):
        """Delega la creación en la capa de servicios (docs/11)."""
        return services.crear_guia(
            local_origen=validated_data["local_origen"],
            local_destino=validated_data["local_destino"],
            lineas=validated_data["lineas"],
            usuario=self.context["request"].user,
        )


class EditarGuiaSerializer(serializers.Serializer):
    """Payload de edición de líneas de una guía en BORRADOR (RF-21)."""

    lineas = CrearGuiaLineaSerializer(many=True, allow_empty=False)

    def update(self, instance, validated_data):
        """Delega la edición en la capa de servicios (docs/11)."""
        return services.editar_guia(
            instance,
            lineas=validated_data["lineas"],
            usuario=self.context["request"].user,
        )


class RecibirGuiaSerializer(serializers.Serializer):
    """Payload de recepción con cantidades parciales opcionales por línea."""

    cantidades = serializers.DictField(
        child=serializers.DecimalField(max_digits=12, decimal_places=4),
        required=False,
    )

    def validate_cantidades(self, valor):
        """Normaliza las claves a entero: el JSON envía ``"12": "30"``."""
        normalizadas = {}
        for clave, cantidad in valor.items():
            try:
                normalizadas[int(clave)] = cantidad
            except (TypeError, ValueError):
                raise serializers.ValidationError(
                    f"Identificador de línea no válido: {clave}."
                )
        return normalizadas

    def guardar(self, guia):
        """Delega la recepción en la capa de servicios (docs/11)."""
        return services.recibir(
            guia,
            cantidades=self.validated_data.get("cantidades"),
            usuario=self.context["request"].user,
        )


class RechazarGuiaSerializer(serializers.Serializer):
    """Payload de rechazo de una guía con motivo obligatorio."""

    motivo = serializers.CharField(max_length=255, allow_blank=False)

    def guardar(self, guia):
        """Delega el rechazo en la capa de servicios (docs/11)."""
        return services.rechazar(
            guia,
            motivo=self.validated_data["motivo"],
            usuario=self.context["request"].user,
        )
