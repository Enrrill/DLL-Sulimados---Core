"""Serializadores del dominio clientes (RF-36).

Validan la *forma* de los datos (obligatoriedad, formato y largos); la
regla de negocio (RIF duplicado, alcance) vive en ``services/cliente.py``.
"""

from rest_framework import serializers

from backend.apps.sales.models import Cliente


class ClienteSerializer(serializers.ModelSerializer):
    """Lectura de cliente."""

    class Meta:
        model = Cliente
        fields = [
            "id",
            "nombre",
            "telefono",
            "correo",
            "rif",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = ["id", "creado_en", "actualizado_en"]


class CrearClienteSerializer(serializers.ModelSerializer):
    """Alta de cliente; el RIF vacío se normaliza en la capa de servicios."""

    class Meta:
        model = Cliente
        fields = ["nombre", "telefono", "correo", "rif"]

    def validate_nombre(self, valor):
        """Exige un nombre no vacío tras recortar los espacios."""
        if not valor.strip():
            raise serializers.ValidationError("El nombre no puede estar vacío.")
        return valor.strip()


class ActualizarClienteSerializer(serializers.ModelSerializer):
    """Edición de cliente; todos los campos son opcionales en PATCH."""

    class Meta:
        model = Cliente
        fields = ["nombre", "telefono", "correo", "rif"]
