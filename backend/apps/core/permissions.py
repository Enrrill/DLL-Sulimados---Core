"""Permisos reutilizables para el núcleo y control de acceso por rol."""

from rest_framework import permissions
from rest_framework.permissions import SAFE_METHODS, BasePermission

from backend.apps.core.choices import RolUsuario


def es_global(usuario):
    """Indica si el usuario tiene alcance global en el sistema.

    Un superusuario, la bandera ``es_global`` o el rol administrador
    habilitan el alcance global. El rol administrador siempre implica
    alcance global (RF-02).
    """

    return bool(
        getattr(usuario, "is_superuser", False)
        or getattr(usuario, "es_global", False)
        or getattr(usuario, "rol", None) == RolUsuario.ADMINISTRADOR
    )


class UsuarioActivo(permissions.IsAuthenticated):
    """Permite el acceso solo a usuarios autenticados y activos."""

    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        return bool(request.user.activo)


class TieneRol(permissions.BasePermission):
    """Permite el acceso a una lista fija de roles."""

    roles = ()

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if not request.user.activo:
            return False
        if request.user.is_superuser:
            return True
        return request.user.rol in self.roles


class EsAdministrador(TieneRol):
    roles = (RolUsuario.ADMINISTRADOR,)


class SoloAdministrador(EsAdministrador):
    """Permite el acceso únicamente a usuarios administradores activos."""


class EsAdministradorOGerente(TieneRol):
    roles = (
        RolUsuario.ADMINISTRADOR,
        RolUsuario.GERENTE,
    )


class AccesoLocal(BasePermission):
    """Restringe la lectura de locales al alcance asignado al usuario."""

    def has_permission(self, request, view):
        if not UsuarioActivo().has_permission(request, view):
            return False
        if request.method in SAFE_METHODS:
            return True
        return EsAdministrador().has_permission(request, view)

    def has_object_permission(self, request, view, obj):
        if not UsuarioActivo().has_permission(request, view):
            return False

        user = request.user

        if request.method not in SAFE_METHODS:
            return EsAdministrador().has_permission(request, view)

        return es_global(user) or user.local_id == obj.pk
