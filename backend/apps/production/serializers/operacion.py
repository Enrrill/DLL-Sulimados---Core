"""Serializadores de operaciones de máquina (RF-33).

Traducen datos para la API; las reglas de negocio viven en
``backend.apps.production.services.operacion``.
"""

from decimal import Decimal

from rest_framework import serializers

from backend.apps.hr.models import Trabajador
from backend.apps.production.choices import ResultadoOperacion
from backend.apps.production.models import (
    Maquina,
    OperacionMaquina,
    PasoProduccion,
)


class OperacionMaquinaSerializer(serializers.ModelSerializer):
    """Representación de lectura de una operación de máquina."""

    orden_produccion = serializers.IntegerField(
        source="paso.orden_produccion_id", read_only=True
    )
    maquina_codigo = serializers.CharField(source="maquina.codigo", read_only=True)
    operador_nombre = serializers.CharField(
        source="operador_trabajador.nombre_completo", read_only=True
    )

    class Meta:
        model = OperacionMaquina
        fields = [
            "id",
            "paso",
            "orden_produccion",
            "maquina",
            "maquina_codigo",
            "operador_trabajador",
            "operador_nombre",
            "duracion_minutos",
            "resultado",
            "nota",
            "activo",
            "creado_en",
        ]
        read_only_fields = fields


class RegistrarOperacionSerializer(serializers.Serializer):
    """Datos de entrada para ``registrar_operacion``."""

    paso = serializers.PrimaryKeyRelatedField(
        queryset=PasoProduccion.objects.select_related("local")
    )
    maquina = serializers.PrimaryKeyRelatedField(queryset=Maquina.objects.all())
    operador_trabajador = serializers.PrimaryKeyRelatedField(
        queryset=Trabajador.objects.all()
    )
    duracion_minutos = serializers.DecimalField(
        max_digits=8, decimal_places=2, min_value=Decimal("0")
    )
    resultado = serializers.ChoiceField(
        choices=ResultadoOperacion.choices, default=ResultadoOperacion.COMPLETADO
    )
    nota = serializers.CharField(
        max_length=300, required=False, allow_blank=True, default=""
    )
