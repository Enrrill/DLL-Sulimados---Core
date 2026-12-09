"""Serializers de DRF para el nucleo del sistema."""

from rest_framework import serializers

from backend.apps.core.models import Local, Usuario


class LocalSerializer(serializers.ModelSerializer):
    """Local del negocio con todos sus datos de contacto."""

    class Meta:
        model = Local
        fields = [
            "id",
            "codigo",
            "nombre",
            "direccion",
            "telefono",
            "persona_contacto",
            "activo",
        ]
        read_only_fields = ["id", "activo"]


class UsuarioSerializer(serializers.ModelSerializer):
    """Representacion de lectura de un usuario del sistema."""

    rol_display = serializers.CharField(source="get_rol_display", read_only=True)
    local_info = LocalSerializer(source="local", read_only=True)

    class Meta:
        model = Usuario
        fields = [
            "id",
            "nombre_usuario",
            "correo",
            "nombre",
            "apellido",
            "rol",
            "rol_display",
            "local",
            "local_info",
            "es_global",
            "activo",
            "is_superuser",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = [
            "id",
            "is_superuser",
            "creado_en",
            "actualizado_en",
        ]


class UsuarioCreateSerializer(serializers.ModelSerializer):
    """Alta de usuario desde administracion, con contrasena obligatoria."""

    password = serializers.CharField(write_only=True, trim_whitespace=False)
    rol_display = serializers.CharField(source="get_rol_display", read_only=True)
    local_info = LocalSerializer(source="local", read_only=True)

    class Meta:
        model = Usuario
        fields = [
            "id",
            "nombre_usuario",
            "correo",
            "nombre",
            "apellido",
            "rol",
            "rol_display",
            "local",
            "local_info",
            "es_global",
            "activo",
            "password",
            "is_superuser",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = [
            "id",
            "is_superuser",
            "activo",
            "creado_en",
            "actualizado_en",
        ]


class UsuarioUpdateSerializer(serializers.ModelSerializer):
    """Edicion de usuario desde administracion; la contrasena es opcional."""

    password = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
        trim_whitespace=False,
    )
    rol_display = serializers.CharField(source="get_rol_display", read_only=True)
    local_info = LocalSerializer(source="local", read_only=True)

    class Meta:
        model = Usuario
        fields = [
            "id",
            "nombre_usuario",
            "correo",
            "nombre",
            "apellido",
            "rol",
            "rol_display",
            "local",
            "local_info",
            "es_global",
            "activo",
            "password",
            "is_superuser",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = [
            "id",
            "is_superuser",
            "activo",
            "creado_en",
            "actualizado_en",
        ]


class PerfilSerializer(serializers.ModelSerializer):
    """Perfil propio; solo nombre, apellido y correo son editables."""

    rol_display = serializers.CharField(source="get_rol_display", read_only=True)
    local_info = LocalSerializer(source="local", read_only=True)

    class Meta:
        model = Usuario
        fields = [
            "id",
            "nombre_usuario",
            "correo",
            "nombre",
            "apellido",
            "rol",
            "rol_display",
            "local",
            "local_info",
            "es_global",
            "activo",
            "creado_en",
            "actualizado_en",
        ]
        read_only_fields = [
            "id",
            "nombre_usuario",
            "rol",
            "local",
            "es_global",
            "activo",
            "creado_en",
            "actualizado_en",
        ]


class CambioPasswordSerializer(serializers.Serializer):
    """Cambio de contrasena propia exigiendo la contrasena actual."""

    password_actual = serializers.CharField(
        write_only=True, trim_whitespace=False
    )
    password_nuevo = serializers.CharField(
        write_only=True, trim_whitespace=False
    )


class RestablecerPasswordSerializer(serializers.Serializer):
    """Restablecimiento de contrasena por un administrador."""

    password = serializers.CharField(write_only=True, trim_whitespace=False)
