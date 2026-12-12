"""Serializers de DRF para el módulo reportes."""

from rest_framework import serializers


class PeriodoSerializer(serializers.Serializer):
    """Valida los parámetros opcionales de año y mes."""

    anio = serializers.IntegerField(
        required=False, min_value=2000, max_value=2100
    )
    mes = serializers.IntegerField(required=False, min_value=1, max_value=12)
