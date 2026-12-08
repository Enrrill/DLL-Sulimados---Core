"""Matriz de permisos RBAC del módulo ventas.

Define los códigos de permiso ``sales.*`` en código (docs/04, sección
"Modelo RBAC desacoplado"), sin migraciones de permisos en BD. El rol del
usuario vive en ``core.Usuario.rol`` y el alcance multi-local se resuelve
con ``acceso_local_permitido`` y ``locales_operables``.
"""

from rest_framework.permissions import BasePermission

from backend.apps.core.choices import RolUsuario

# ============================================================
# Códigos de permiso del módulo
# ============================================================


class PermisoVentas:
    """Códigos de permiso consultables por ``usuario_tiene_permiso``."""

    CLIENTE_VER = "sales.cliente.ver"
    CLIENTE_ADMIN = "sales.cliente.administrar"
    PEDIDO_VER = "sales.pedido.ver"
    PEDIDO_CREAR = "sales.pedido.crear"
    PEDIDO_MODIFICAR_PRECIO = "sales.pedido.modificar_precio"
    PEDIDO_ANULAR = "sales.pedido.anular"
    COBRO_VER = "sales.cobro.ver"
    COBRO_REGISTRAR = "sales.cobro.registrar"
    COBRO_ANULAR = "sales.cobro.anular"
    FACTURA_VER = "sales.factura.ver"
    FACTURA_EMITIR = "sales.factura.emitir"
    FACTURA_ANULAR = "sales.factura.anular"


TODOS_LOS_PERMISOS = frozenset(
    getattr(PermisoVentas, nombre)
    for nombre in dir(PermisoVentas)
    if not nombre.startswith("_")
)

# ============================================================
# Matriz rol -> permisos
# ============================================================

_PERMISOS_VENDEDOR = frozenset(
    {
        PermisoVentas.CLIENTE_VER,
        PermisoVentas.CLIENTE_ADMIN,
        PermisoVentas.PEDIDO_VER,
        PermisoVentas.PEDIDO_CREAR,
        PermisoVentas.COBRO_VER,
        PermisoVentas.COBRO_REGISTRAR,
        PermisoVentas.FACTURA_VER,
        PermisoVentas.FACTURA_EMITIR,
    }
)

_PERMISOS_OPERARIO = frozenset(
    {
        PermisoVentas.PEDIDO_VER,
    }
)

MATRIZ_PERMISOS = {
    RolUsuario.ADMINISTRADOR: TODOS_LOS_PERMISOS,
    RolUsuario.GERENTE: TODOS_LOS_PERMISOS,
    RolUsuario.VENDEDOR: _PERMISOS_VENDEDOR,
    RolUsuario.OPERARIO: _PERMISOS_OPERARIO,
}


# ============================================================
# API de consulta
# ============================================================


def usuario_tiene_permiso(usuario, codigo):
    """Indica si el rol del usuario posee el código de permiso dado.

    Recibe:
        usuario: Usuario autenticado (``core.Usuario``).
        codigo: Código tipo ``sales.pedido.crear``.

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


class TienePermisoVentas(BasePermission):
    """DRF: exige que el rol del usuario tenga el permiso de la vista.

    Uso en un viewset::

        permission_classes = [IsAuthenticated, TienePermisoVentas]
        permiso_requerido = PermisoVentas.PEDIDO_VER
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
