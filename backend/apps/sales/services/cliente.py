"""Servicios de gestión de clientes e historial de pedidos (RF-36).

Dominio de Luis: CRUD con baja lógica, normalización de consumidor final
y consulta de historial filtrada por alcance multi-local.
"""

from django.db.models import Q

from backend.apps.sales.models import Cliente
from backend.apps.sales.permissions import locales_operables


def listar_clientes(usuario, *, search=None, con_rif=None):
    """Lista clientes activos con búsqueda opcional.

    Recibe:
        usuario: Usuario autenticado. Los clientes no tienen local propio,
            por lo que el alcance multi-local no se aplica aquí.
        search: Texto a buscar en nombre, RIF, teléfono o correo.
        con_rif: True = solo con RIF, False = solo consumidor final.

    Retorna:
        QuerySet de ``Cliente`` activos.
    """
    queryset = Cliente.objects.filter(activo=True)

    if search:
        queryset = queryset.filter(
            Q(nombre__icontains=search)
            | Q(rif__icontains=search)
            | Q(telefono__icontains=search)
            | Q(correo__icontains=search)
        )

    if con_rif is True:
        queryset = queryset.filter(rif__isnull=False).exclude(rif="")
    elif con_rif is False:
        # Un consumidor final puede haber quedado como NULL o como cadena vacía.
        queryset = queryset.filter(Q(rif__isnull=True) | Q(rif=""))

    return queryset.order_by("nombre")


def obtener_cliente(usuario, cliente_id):
    """Obtiene un cliente activo por su identificador.

    Recibe:
        usuario: Usuario autenticado.
        cliente_id: ID del ``Cliente``.

    Retorna:
        Instancia ``Cliente``.

    Lanza:
        ``Cliente.DoesNotExist`` si no existe o está inactivo.
    """
    return Cliente.objects.get(pk=cliente_id, activo=True)


def _rif_normalizado(rif):
    """Recorta el RIF y lo convierte en ``None`` si queda vacío.

    Recibe:
        rif: Cadena recibida del cliente (o ``None``).

    Retorna:
        Cadena recortada o ``None`` (consumidor final).
    """
    return (rif or "").strip() or None


def _validar_rif_disponible(rif, *, excluir_pk=None):
    """Comprueba que nadie más use ese RIF estando activo.

    Recibe:
        rif: RIF ya normalizado (o ``None`` para saltar la comprobación).
        excluir_pk: ID a excluir, para no chocar al editar el propio registro.

    Lanza:
        ValueError si el RIF ya pertenece a otro cliente activo.
    """
    if not rif:
        return

    duplicados = Cliente.objects.filter(rif=rif, activo=True)
    if excluir_pk is not None:
        duplicados = duplicados.exclude(pk=excluir_pk)

    if duplicados.exists():
        raise ValueError(f"Ya existe un cliente activo con el RIF {rif}.")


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

    Lanza:
        ValueError si ya existe un cliente activo con ese RIF.
    """
    rif_normalizado = _rif_normalizado(rif)
    _validar_rif_disponible(rif_normalizado)

    return Cliente.objects.create(
        nombre=nombre.strip(),
        telefono=(telefono or "").strip(),
        correo=(correo or "").strip(),
        rif=rif_normalizado,
    )


def actualizar_cliente(cliente, *, datos, usuario=None):
    """Actualiza los datos de un cliente existente.

    Recibe:
        cliente: Instancia ``Cliente``.
        datos: Diccionario de campos permitidos.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``Cliente`` actualizada.

    Lanza:
        ValueError si el nuevo RIF pertenece a otro cliente activo.
    """
    for campo, valor in datos.items():
        setattr(cliente, campo, valor)

    cliente.rif = _rif_normalizado(cliente.rif)
    _validar_rif_disponible(cliente.rif, excluir_pk=cliente.pk)

    cliente.save()
    return cliente


def desactivar_cliente(cliente, *, usuario=None):
    """Realiza la baja lógica (``activo=False``) de un cliente.

    Recibe:
        cliente: Instancia ``Cliente``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``Cliente`` desactivada.
    """
    cliente.activo = False
    cliente.save(update_fields=["activo", "actualizado_en"])
    return cliente


def historial_pedidos_cliente(usuario, cliente):
    """Devuelve los pedidos de un cliente visibles por el alcance del usuario.

    Recibe:
        usuario: Usuario autenticado.
        cliente: Instancia ``Cliente``.

    Retorna:
        QuerySet de ``PedidoVenta`` activos filtrado por
        ``locales_operables(usuario)``.
    """
    return (
        cliente.pedidos.filter(
            activo=True,
            local__in=locales_operables(usuario),
        )
        .select_related("cliente", "local", "vendedor")
        .order_by("-creado_en")
    )
