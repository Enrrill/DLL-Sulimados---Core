"""Matriz de permisos RBAC del módulo inventario.

Define los códigos de permiso ``inventory.*`` y ``catalog.solo_lectura``
en código (docs/04, sección "Modelo RBAC desacoplado"), sin migraciones
de permisos en BD. El rol del usuario vive en ``core.Usuario.rol`` y el
alcance multi-local (RF-16) se resuelve con ``acceso_local_permitido``.
"""

from rest_framework.permissions import BasePermission

from backend.apps.core.choices import RolUsuario

# ============================================================
# Códigos de permiso del módulo
# ============================================================


class PermisoInventario:
    """Códigos de permiso consultables por ``usuario_tiene_permiso``."""

    STOCK_VER = "inventory.stock.ver"
    STOCK_CONSOLIDADO = "inventory.stock.consolidado"
    MOVIMIENTO_VER = "inventory.movimiento.ver"
    LOTE_VER = "inventory.lote.ver"
    LOTE_ENTRADA = "inventory.lote.entrada"
    LOTE_CONSUMIR = "inventory.lote.consumir"
    LOTE_ADMINISTRAR = "inventory.lote.administrar"
    TRANSFERENCIA_VER = "inventory.transferencia.ver"
    TRANSFERENCIA_CREAR = "inventory.transferencia.crear"
    TRANSFERENCIA_DESPACHAR = "inventory.transferencia.despachar"
    TRANSFERENCIA_RECIBIR = "inventory.transferencia.recibir"
    TRANSFERENCIA_RECHAZAR = "inventory.transferencia.rechazar"
    NIVEL_MINIMO_ADMIN = "inventory.nivel_minimo.administrar"
    VALORIZACION_VER = "inventory.valorizacion.ver"
    CATALOGO_LECTURA = "catalog.solo_lectura"


TODOS_LOS_PERMISOS = frozenset(
    getattr(PermisoInventario, nombre)
    for nombre in dir(PermisoInventario)
    if not nombre.startswith("_")
)

# ============================================================
# Matriz rol -> permisos
# ============================================================

_PERMISOS_OPERARIO = frozenset(
    {
        PermisoInventario.STOCK_VER,
        PermisoInventario.MOVIMIENTO_VER,
        PermisoInventario.LOTE_VER,
        PermisoInventario.LOTE_ENTRADA,
        PermisoInventario.LOTE_CONSUMIR,
        PermisoInventario.TRANSFERENCIA_VER,
        PermisoInventario.TRANSFERENCIA_CREAR,
        PermisoInventario.TRANSFERENCIA_DESPACHAR,
        PermisoInventario.TRANSFERENCIA_RECIBIR,
        PermisoInventario.TRANSFERENCIA_RECHAZAR,
        PermisoInventario.CATALOGO_LECTURA,
    }
)

_PERMISOS_VENDEDOR = frozenset(
    {
        PermisoInventario.STOCK_VER,
        PermisoInventario.LOTE_VER,
        PermisoInventario.TRANSFERENCIA_VER,
        PermisoInventario.CATALOGO_LECTURA,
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
        Usuario autenticado (``core.Usuario``).
        Código tipo ``inventory.lote.consumir``.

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
    """Valida el alcance multi-local del usuario sobre un local (RF-16).

    Recibe:
        Usuario autenticado.
        Local consultado u operado (``core.Local`` o None).

    Retorna:
        True si el usuario puede ver u operar ese local: superusuario,
        ``es_global``, sin local asignado sobre catálogos globales, o
        coincidencia exacta de su local.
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


class TienePermisoInventario(BasePermission):
    """DRF: exige que el rol del usuario tenga el permiso de la vista.

    Uso en un viewset::

        permission_classes = [IsAuthenticated, TienePermisoInventario]
        permiso_requerido = PermisoInventario.STOCK_VER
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
