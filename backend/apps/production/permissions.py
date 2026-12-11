"""Matriz de permisos RBAC del módulo producción.

Define los códigos de permiso ``production.*`` en código (docs/04, sección
"Modelo RBAC desacoplado"), sin migraciones de permisos en BD. El rol del
usuario vive en ``core.Usuario.rol`` y el alcance multi-local se resuelve
con ``acceso_local_permitido`` y ``locales_operables``.
"""

from rest_framework.permissions import BasePermission

from backend.apps.core.choices import RolUsuario

# ============================================================
# Códigos de permiso del módulo
# ============================================================


class PermisoProduccion:
    """Códigos de permiso consultables por ``usuario_tiene_permiso``."""

    MAQUINA_VER = "production.maquina.ver"
    MAQUINA_ADMIN = "production.maquina.administrar"
    ORDEN_VER = "production.orden.ver"
    ORDEN_CREAR = "production.orden.crear"
    ORDEN_CERRAR = "production.orden.cerrar"
    ORDEN_ANULAR = "production.orden.anular"
    PASO_OPERAR = "production.paso.operar"
    CONSUMO_REGISTRAR = "production.consumo.registrar"
    OPERACION_REGISTRAR = "production.operacion.registrar"


TODOS_LOS_PERMISOS = frozenset(
    getattr(PermisoProduccion, nombre)
    for nombre in dir(PermisoProduccion)
    if not nombre.startswith("_")
)

# ============================================================
# Matriz rol -> permisos
# ============================================================

_PERMISOS_OPERARIO = frozenset(
    {
        PermisoProduccion.MAQUINA_VER,
        PermisoProduccion.ORDEN_VER,
        PermisoProduccion.ORDEN_CREAR,
        PermisoProduccion.ORDEN_CERRAR,
        PermisoProduccion.PASO_OPERAR,
        PermisoProduccion.CONSUMO_REGISTRAR,
        PermisoProduccion.OPERACION_REGISTRAR,
    }
)

_PERMISOS_VENDEDOR = frozenset(
    {
        PermisoProduccion.ORDEN_VER,
    }
)

MATRIZ_PERMISOS = {
    RolUsuario.ADMINISTRADOR: TODOS_LOS_PERMISOS,
    RolUsuario.GERENTE: TODOS_LOS_PERMISOS,
    RolUsuario.OPERARIO: _PERMISOS_OPERARIO,
    RolUsuario.VENDEDOR: _PERMISOS_VENDEDOR,
}


# ============================================================
# API de consulta
# ============================================================


def usuario_tiene_permiso(usuario, codigo):
    """Indica si el rol del usuario posee el código de permiso dado.

    Recibe:
        usuario: Usuario autenticado (``core.Usuario``).
        codigo: Código tipo ``production.orden.crear``.

    Retorna:
        True si el rol (o el superusuario) tiene el permiso.
    """
    if getattr(usuario, "is_superuser", False):
        return True
    return codigo in MATRIZ_PERMISOS.get(usuario.rol, frozenset())


def codigos_de_rol(rol):
    """Devuelve el conjunto de códigos de permiso de un rol."""
    return MATRIZ_PERMISOS.get(rol, frozenset())


def acceso_local_permitido(usuario, local):
    """Valida el alcance multi-local del usuario sobre un local.

    Recibe:
        usuario: Usuario autenticado.
        local: Local consultado u operado (``core.Local`` o None).

    Retorna:
        True si el usuario puede ver u operar ese local: superusuario,
        ``es_global``, sin restricción de local o coincidencia exacta.
    """
    if getattr(usuario, "is_superuser", False) or usuario.es_global:
        return True
    if local is None:
        return True
    return usuario.local_id == local.id


def locales_operables(usuario):
    """Devuelve el queryset de locales que el usuario puede operar.

    Retorna:
        Todos los locales si es global; solo su local si está asignado;
        vacío en cualquier otro caso.
    """
    from backend.apps.core.models import Local

    if getattr(usuario, "is_superuser", False) or usuario.es_global:
        return Local.objects.all()
    if usuario.local_id is None:
        return Local.objects.none()
    return Local.objects.filter(pk=usuario.local_id)


class TienePermisoProduccion(BasePermission):
    """DRF: exige que el rol del usuario tenga el permiso de la vista.

    Uso en un viewset::

        permission_classes = [IsAuthenticated, TienePermisoProduccion]
        permiso_requerido = PermisoProduccion.ORDEN_VER
    """

    codigo = None

    def has_permission(self, request, view):
        """Evalúa el permiso para la petición autenticada."""
        usuario = request.user
        if not usuario or not usuario.is_authenticated:
            return False
        codigo = getattr(view, "permiso_requerido", self.codigo)
        if codigo is None:
            return True
        return usuario_tiene_permiso(usuario, codigo)
