"""Serializadores de pasos de producción (RF-31).

Traducen datos para la API; las reglas de negocio viven en
``backend.apps.production.services.paso``.
"""

from rest_framework import serializers

from backend.apps.core.models import Local
from backend.apps.hr.models import Trabajador
from backend.apps.production.choices import TipoPaso
from backend.apps.production.models import OrdenProduccion, PasoProduccion


class PasoProduccionSerializer(serializers.ModelSerializer):
    """Representación de lectura de un paso de producción."""

    orden_codigo = serializers.CharField(
        source="orden_produccion.codigo", read_only=True
    )
    local_codigo = serializers.CharField(source="local.codigo", read_only=True)
    trabajador_nombre = serializers.CharField(
        source="trabajador.nombre_completo", read_only=True, default=""
    )

    class Meta:
        model = PasoProduccion
        fields = [
            "id",
            "orden_produccion",
            "orden_codigo",
            "orden_paso",
            "tipo",
            "local",
            "local_codigo",
            "trabajador",
            "trabajador_nombre",
            "descripcion_tarea",
            "estado",
            "iniciado_en",
            "terminado_en",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = fields


class _PasoProduccionWriteSerializer(serializers.Serializer):
    """Campos comunes para crear un paso de la ruta."""

    orden_paso = serializers.IntegerField(min_value=1, max_value=32767)
    tipo = serializers.ChoiceField(
        choices=TipoPaso.choices, default=TipoPaso.IMPRESION
    )
    local = serializers.PrimaryKeyRelatedField(queryset=Local.objects.all())
    trabajador = serializers.PrimaryKeyRelatedField(
        queryset=Trabajador.objects.filter(activo=True),
        required=False,
        allow_null=True,
    )
    descripcion_tarea = serializers.CharField(
        max_length=300, required=False, allow_blank=True, default=""
    )


class CrearPasoAnidadoSerializer(_PasoProduccionWriteSerializer):
    """Paso para crear junto con la orden (la orden viene del padre)."""


class CrearPasoProduccionSerializer(_PasoProduccionWriteSerializer):
    """Datos de entrada para ``agregar_paso`` desde la API."""

    orden_produccion = serializers.PrimaryKeyRelatedField(
        queryset=OrdenProduccion.objects.filter(activo=True)
    )


class ActualizarPasoProduccionSerializer(serializers.Serializer):
    """Datos editables para ``actualizar_paso`` (todos opcionales)."""

    tipo = serializers.ChoiceField(choices=TipoPaso.choices, required=False)
    descripcion_tarea = serializers.CharField(
        max_length=300, required=False, allow_blank=True
    )


class AsignarTrabajadorSerializer(serializers.Serializer):
    """Datos de entrada para ``asignar_trabajador``."""

    trabajador = serializers.PrimaryKeyRelatedField(
        queryset=Trabajador.objects.filter(activo=True)
    )
