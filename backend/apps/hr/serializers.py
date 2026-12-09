"""Serializers de DRF para el modulo recursos humanos (RF-48)."""

from rest_framework import serializers

from backend.apps.core.serializers import LocalSerializer
from backend.apps.hr.models import Trabajador, TrabajadorLocal
from backend.apps.hr.permissions import puede_gestionar_local


def _usuario_info(trabajador):
    """Devuelve un resumen del usuario vinculado, si existe."""
    if trabajador.usuario_id is None:
        return None
    usuario = trabajador.usuario
    return {
        "id": usuario.pk,
        "nombre_usuario": usuario.nombre_usuario,
        "correo": usuario.correo,
        "rol": usuario.rol,
    }


class TrabajadorLocalSerializer(serializers.ModelSerializer):
    """Representacion de lectura de una asignacion trabajador-local."""

    trabajador_nombre = serializers.CharField(
        source="trabajador.nombre_completo", read_only=True
    )
    local_info = LocalSerializer(source="local", read_only=True)

    class Meta:
        model = TrabajadorLocal
        fields = [
            "id",
            "trabajador",
            "trabajador_nombre",
            "local",
            "local_info",
            "es_principal",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = [
            "id",
            "trabajador",
            "trabajador_nombre",
            "local",
            "local_info",
            "activo",
            "creado_en",
            "actualizado_en",
        ]


class TrabajadorLocalCreateSerializer(serializers.ModelSerializer):
    """Alta de una asignacion trabajador-local."""

    trabajador_nombre = serializers.CharField(
        source="trabajador.nombre_completo", read_only=True
    )
    local_info = LocalSerializer(source="local", read_only=True)

    class Meta:
        model = TrabajadorLocal
        fields = [
            "id",
            "trabajador",
            "trabajador_nombre",
            "local",
            "local_info",
            "es_principal",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = [
            "id",
            "trabajador_nombre",
            "local_info",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        validators = []

    def validate(self, attrs):
        """Valida el alcance del local y el estado del trabajador."""
        attrs = super().validate(attrs)
        request = self.context.get("request")
        local = attrs.get("local")
        trabajador = attrs.get("trabajador")

        if request is not None and local is not None:
            if not puede_gestionar_local(request.user, local):
                raise serializers.ValidationError(
                    {"local": ["No tienes alcance sobre ese local."]}
                )

        if trabajador is not None and not trabajador.activo:
            raise serializers.ValidationError(
                {"trabajador": ["El trabajador esta dado de baja."]}
            )

        return attrs


class TrabajadorLocalUpdateSerializer(serializers.ModelSerializer):
    """Edicion de una asignacion; solo cambia la marca de principal."""

    class Meta:
        model = TrabajadorLocal
        fields = ["es_principal"]


class TrabajadorSerializer(serializers.ModelSerializer):
    """Representacion de lectura de un trabajador y sus asignaciones."""

    cargo_display = serializers.CharField(
        source="get_cargo_display", read_only=True
    )
    usuario_info = serializers.SerializerMethodField()
    asignaciones = serializers.SerializerMethodField()

    class Meta:
        model = Trabajador
        fields = [
            "id",
            "nombre_completo",
            "cargo",
            "cargo_display",
            "telefono",
            "correo",
            "fecha_ingreso",
            "usuario",
            "usuario_info",
            "asignaciones",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = [
            "id",
            "cargo_display",
            "usuario_info",
            "asignaciones",
            "activo",
            "creado_en",
            "actualizado_en",
        ]

    def get_usuario_info(self, obj):
        """Resumen del usuario del sistema vinculado al trabajador."""
        return _usuario_info(obj)

    def get_asignaciones(self, obj):
        """Asignaciones del trabajador, activas e inactivas."""
        return TrabajadorLocalSerializer(obj.asignaciones.all(), many=True).data


class TrabajadorWriteSerializer(serializers.ModelSerializer):
    """Alta y edicion de trabajadores."""

    cargo_display = serializers.CharField(
        source="get_cargo_display", read_only=True
    )
    usuario_info = serializers.SerializerMethodField()

    class Meta:
        model = Trabajador
        fields = [
            "id",
            "nombre_completo",
            "cargo",
            "cargo_display",
            "telefono",
            "correo",
            "fecha_ingreso",
            "usuario",
            "usuario_info",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = [
            "id",
            "cargo_display",
            "usuario_info",
            "activo",
            "creado_en",
            "actualizado_en",
        ]

    def get_usuario_info(self, obj):
        """Resumen del usuario del sistema vinculado al trabajador."""
        return _usuario_info(obj)
