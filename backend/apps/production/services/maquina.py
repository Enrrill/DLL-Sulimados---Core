"""Servicios de gestión del parque de máquinas (RF-33).

Dominio de Pablo: CRUD de máquinas por local, cambio de estado operativo
y baja lógica.
"""


def listar_maquinas(usuario, *, local=None, tipo=None, estado=None, search=None):
    """Lista máquinas activas filtradas por alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        local: ``Local`` opcional.
        tipo: Valor de ``TipoMaquina``.
        estado: Valor de ``EstadoMaquina``.
        search: Búsqueda por código o nombre.

    Retorna:
        QuerySet de ``Maquina``.
    """
    raise NotImplementedError("Hito 1 (Pablo): implementar listar_maquinas.")


def obtener_maquina(usuario, maquina_id):
    """Obtiene una máquina activa validando alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        maquina_id: ID de la ``Maquina``.

    Retorna:
        Instancia ``Maquina``.
    """
    raise NotImplementedError("Hito 1 (Pablo): implementar obtener_maquina.")


def crear_maquina(
    usuario, *, codigo, nombre, local, tipo="OTRO", estado="OPERATIVA"
):
    """Crea una máquina asignada a un local operable por el usuario.

    Recibe:
        usuario: Usuario autenticado.
        codigo: Código único de máquina.
        nombre: Nombre descriptivo.
        local: Instancia ``core.Local``.
        tipo: Valor de ``TipoMaquina``.
        estado: Valor de ``EstadoMaquina``.

    Retorna:
        Instancia ``Maquina`` creada.
    """
    raise NotImplementedError("Hito 1 (Pablo): implementar crear_maquina.")


def actualizar_maquina(maquina, *, datos, usuario=None):
    """Actualiza datos de una máquina existente validando scope local.

    Recibe:
        maquina: Instancia ``Maquina``.
        datos: Diccionario de campos editables.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``Maquina`` actualizada.
    """
    raise NotImplementedError("Hito 1 (Pablo): implementar actualizar_maquina.")


def cambiar_estado_maquina(maquina, *, estado, usuario=None):
    """Cambia el estado operativo de una máquina (``OPERATIVA``, ``MANTENIMIENTO``, ``INACTIVA``).

    Recibe:
        maquina: Instancia ``Maquina``.
        estado: Nuevo valor de ``EstadoMaquina``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``Maquina`` actualizada.
    """
    raise NotImplementedError("Hito 1 (Pablo): implementar cambiar_estado_maquina.")


def desactivar_maquina(maquina, *, usuario=None):
    """Realiza baja lógica (``activo=False``) de una máquina.

    Recibe:
        maquina: Instancia ``Maquina``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``Maquina`` desactivada.
    """
    raise NotImplementedError("Hito 1 (Pablo): implementar desactivar_maquina.")
