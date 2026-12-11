"""Serializadores del parque de máquinas (RF-33).

Traducen datos para la API; las reglas de negocio viven en
``backend.apps.production.services.maquina``.
"""

from rest_framework import serializers

from backend.apps.core.models import Local
from backend.apps.production.choices import EstadoMaquina, TipoMaquina
from backend.apps.production.models import Maquina


class MaquinaSerializer(serializers.ModelSerializer):
    """Representación de lectura de una máquina."""

    local_codigo = serializers.CharField(source="local.codigo", read_only=True)

    class Meta:
        model = Maquina
        fields = [
            "id",
            "codigo",
            "nombre",
            "local",
            "local_codigo",
            "tipo",
            "estado",
            "horas_operativas",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = fields


class CrearMaquinaSerializer(serializers.Serializer):
    """Datos de entrada para ``crear_maquina``."""

    codigo = serializers.CharField(max_length=30)
    nombre = serializers.CharField(max_length=100)
    local = serializers.PrimaryKeyRelatedField(queryset=Local.objects.all())
    tipo = serializers.ChoiceField(
        choices=TipoMaquina.choices, default=TipoMaquina.OTRO
    )
    estado = serializers.ChoiceField(
        choices=EstadoMaquina.choices, default=EstadoMaquina.OPERATIVA
    )


class ActualizarMaquinaSerializer(serializers.Serializer):
    """Datos editables para ``actualizar_maquina`` (todos opcionales)."""

    codigo = serializers.CharField(max_length=30, required=False)
    nombre = serializers.CharField(max_length=100, required=False)
    local = serializers.PrimaryKeyRelatedField(
        queryset=Local.objects.all(), required=False
    )
    tipo = serializers.ChoiceField(choices=TipoMaquina.choices, required=False)


class CambiarEstadoMaquinaSerializer(serializers.Serializer):
    """Datos de entrada para ``cambiar_estado_maquina``."""

    estado = serializers.ChoiceField(choices=EstadoMaquina.choices)
