"""Servicios de gestión de clientes e historial de pedidos (RF-36).

Dominio de Luis: CRUD con baja lógica, normalización de consumidor final
y consulta de historial filtrada por alcance multi-local.
"""


def listar_clientes(usuario, *, search=None, con_rif=None):
    """Lista clientes activos con búsqueda opcional.

    Recibe:
        usuario: Usuario autenticado.
        search: Texto a buscar en nombre, RIF, teléfono o correo.
        con_rif: Booleano opcional (True = solo con RIF, False = consumidor final).

    Retorna:
        QuerySet de ``Cliente``.
    """
    raise NotImplementedError("Hito 1 (Luis): implementar listar_clientes.")


def obtener_cliente(usuario, cliente_id):
    """Obtiene un cliente activo por su identificador.

    Recibe:
        usuario: Usuario autenticado.
        cliente_id: ID del ``Cliente``.

    Retorna:
        Instancia ``Cliente``.
    """
    raise NotImplementedError("Hito 1 (Luis): implementar obtener_cliente.")


def crear_cliente(usuario, *, nombre, telefono="", correo="", rif=None):
    """Crea un cliente normalizando RIF vacío a ``None`` (consumidor final).

    Recibe:
        usuario: Usuario autenticado.
        nombre: Nombre o razón social.
        telefono: Teléfono de contacto.
        correo: Correo electrónico.
        rif: RIF o cédula opcional.

    Retorna:
        Instancia ``Cliente`` creada.
    """
    raise NotImplementedError("Hito 1 (Luis): implementar crear_cliente.")


def actualizar_cliente(cliente, *, datos, usuario=None):
    """Actualiza los datos de un cliente existente.

    Recibe:
        cliente: Instancia ``Cliente``.
        datos: Diccionario de campos permitidos.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``Cliente`` actualizada.
    """
    raise NotImplementedError("Hito 1 (Luis): implementar actualizar_cliente.")


def desactivar_cliente(cliente, *, usuario=None):
    """Realiza la baja lógica (``activo=False``) de un cliente.

    Recibe:
        cliente: Instancia ``Cliente``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``Cliente`` desactivada.
    """
    raise NotImplementedError("Hito 1 (Luis): implementar desactivar_cliente.")


def historial_pedidos_cliente(usuario, cliente):
    """Devuelve los pedidos de un cliente visibles por el alcance del usuario.

    Recibe:
        usuario: Usuario autenticado.
        cliente: Instancia ``Cliente``.

    Retorna:
        QuerySet de ``PedidoVenta`` filtrado por ``locales_operables(usuario)``.
    """
    raise NotImplementedError("Hito 1 (Luis): implementar historial_pedidos_cliente.")
