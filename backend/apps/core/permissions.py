"""Permisos reutilizables para control de acceso por rol."""

from rest_framework import permissions

from backend.apps.core.choices import RolUsuario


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


class EsAdministradorOGerente(TieneRol):
    roles = (
        RolUsuario.ADMINISTRADOR,
        RolUsuario.GERENTE,
    )
