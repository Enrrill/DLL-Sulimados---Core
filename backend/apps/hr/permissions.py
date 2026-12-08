"""Permisos y alcance del modulo recursos humanos (RF-48)."""

from rest_framework.permissions import BasePermission

from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local
from backend.apps.core.permissions import es_global
from backend.apps.hr.models import Trabajador


def puede_gestionar_local(usuario, local):
    """Indica si el usuario puede gestionar un local concreto."""
    if es_global(usuario):
        return True
    return bool(
        getattr(usuario, "rol", None) == RolUsuario.GERENTE
        and local is not None
        and getattr(usuario, "local_id", None) == local.pk
    )


def locales_gestionados(usuario):
    """Devuelve los locales que el usuario puede gestionar."""
    if es_global(usuario):
        return Local.objects.all()
    local_id = getattr(usuario, "local_id", None)
    if getattr(usuario, "rol", None) == RolUsuario.GERENTE and local_id:
        return Local.objects.filter(pk=local_id)
    return Local.objects.none()


def trabajadores_gestionados(usuario):
    """Devuelve los trabajadores visibles segun el alcance del usuario."""
    if es_global(usuario):
        return Trabajador.objects.all()
    local_id = getattr(usuario, "local_id", None)
    if getattr(usuario, "rol", None) == RolUsuario.GERENTE and local_id:
        return Trabajador.objects.filter(
            asignaciones__activo=True,
            asignaciones__local_id=local_id,
        ).distinct()
    return Trabajador.objects.none()


class PuedeGestionarRRHH(BasePermission):
    """Permite RRHH solo a administradores globales y gerentes de local."""

    def has_permission(self, request, view):
        usuario = request.user
        if not usuario or not usuario.is_authenticated:
            return False
        if not getattr(usuario, "activo", False):
            return False
        if es_global(usuario):
            return True
        return bool(
            getattr(usuario, "rol", None) == RolUsuario.GERENTE
            and getattr(usuario, "local_id", None) is not None
        )
