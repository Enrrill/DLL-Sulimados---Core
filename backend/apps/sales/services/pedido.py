"""Servicios de pedidos de venta y máquina de estados (RF-37..39, RF-43).

Dominio de Enrrill: creación/edición de pedidos con líneas, cotización
desde ``pricing`` con bloqueo de precio, máquina de estados y anulación
con reversa. La lógica de negocio vive exclusivamente en este módulo.
"""

from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation

from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.db.models import Prefetch, Q
from django.utils import timezone

from backend.apps.audit.choices import AccionAuditoria
from backend.apps.catalog.models import (
    Material,
    Servicio,
    UnidadMedida,
    VarianteProducto,
)
from backend.apps.core.choices import TipoComprobante
from backend.apps.core.models import ContadorCorrelativo
from backend.apps.hr.models import Trabajador
from backend.apps.pricing.choices import Moneda
from backend.apps.pricing.models import ItemMatrizPrecios
from backend.apps.sales.choices import (
    EstadoFactura,
    EstadoPedido,
    TipoLineaPedido,
)
from backend.apps.sales.models import (
    Cliente,
    Cobro,
    Factura,
    LineaPedido,
    PedidoVenta,
)
from backend.apps.sales.permissions import (
    PermisoVentas,
    acceso_local_permitido,
    locales_operables,
    usuario_tiene_permiso,
)

_CENTAVOS = Decimal("0.01")

_VISTAS_PEDIDOS = {
    "abiertos": (
        EstadoPedido.COTIZADO,
        EstadoPedido.CONFIRMADO,
        EstadoPedido.EN_PRODUCCION,
        EstadoPedido.LISTO,
    ),
    "ventas": (
        EstadoPedido.ENTREGADO,
        EstadoPedido.FACTURADO,
    ),
}

_ESTADOS_SIN_EDICION = (EstadoPedido.FACTURADO, EstadoPedido.ANULADO)


@dataclass(frozen=True)
class Cotizacion:
    """Resultado interno de cotizar una línea contra ``pricing`` (RF-39).

    Recibe:
        precio_unitario: Precio final ya calculado y cuantizado.
        moneda: Moneda del precio (``USD`` o ``VES``).
        item_precio: Ítem de la matriz que originó el precio, si aplica.
    """

    precio_unitario: Decimal
    moneda: str
    item_precio: ItemMatrizPrecios | None


# ============================================================
# Helpers de validación y alcance
# ============================================================


def _validar_alcance(usuario, local, *, accion="operar"):
    """Valida el alcance multi-local del usuario sobre el local (RF-16).

    Recibe:
        usuario: Usuario autenticado o ``None`` en llamadas internas.
        local: ``Local`` sobre el que se opera.
        accion: Texto descriptivo para el mensaje de error.

    Lanza:
        PermissionDenied si el usuario no puede operar ese local.
    """
    if usuario is not None and not acceso_local_permitido(usuario, local):
        raise PermissionDenied(f"Sin acceso al local {local.codigo} para {accion}.")


def _a_decimal(valor, campo):
    """Convierte un valor a ``Decimal`` con un mensaje de error claro.

    Recibe:
        valor: Número, cadena o ``Decimal`` a convertir.
        campo: Nombre del campo para el mensaje de validación.

    Retorna:
        El valor convertido a ``Decimal``.

    Lanza:
        ValueError si el valor no es numérico.
    """
    try:
        return Decimal(str(valor))
    except (InvalidOperation, TypeError, ValueError) as exc:
        raise ValueError(f"{campo} debe ser un valor numérico.") from exc


def _resolver_relacion(valor, modelo, etiqueta):
    """Resuelve una instancia o su identificador primario.

    Recibe:
        valor: Instancia del modelo, PK o ``None``.
        modelo: Clase del modelo esperado.
        etiqueta: Nombre legible para el mensaje de error.

    Retorna:
        La instancia resuelta o ``None``.

    Lanza:
        ValueError si el identificador no existe.
    """
    if valor is None:
        return None
    if isinstance(valor, modelo):
        return valor
    try:
        return modelo.objects.get(pk=valor)
    except (TypeError, ValueError, modelo.DoesNotExist) as exc:
        raise ValueError(f"{etiqueta} no existe.") from exc


def _resolver_cliente(cliente):
    """Resuelve el cliente a partir de una instancia o de su PK."""
    return _resolver_relacion(cliente, Cliente, "El cliente indicado")


def _resolver_vendedor(valor, *, usuario=None, derivar=True):
    """Resuelve el vendedor opcional del pedido.

    Recibe:
        valor: Instancia ``hr.Trabajador``, PK o ``None``.
        usuario: Usuario autenticado para derivar su trabajador asociado.
        derivar: Si es ``True`` y no se envía vendedor, toma el trabajador
            vinculado al usuario.

    Retorna:
        Instancia ``Trabajador`` o ``None``.
    """
    if valor is not None:
        return _resolver_relacion(valor, Trabajador, "El vendedor indicado")
    if derivar and usuario is not None:
        return Trabajador.objects.filter(usuario=usuario, activo=True).first()
    return None


def _validar_moneda(moneda):
    """Valida que la moneda esté admitida por el sistema.

    Recibe:
        moneda: ``USD`` o ``VES``.

    Retorna:
        La misma moneda validada.

    Lanza:
        ValueError si no está admitida.
    """
    if moneda not in Moneda.values:
        raise ValueError(
            f"Moneda no admitida: {moneda}. " f"Use una de {tuple(Moneda.values)}."
        )
    return moneda


# ============================================================
# Helpers de líneas y cotización
# ============================================================


def _validar_destino_linea(datos, tipo_linea):
    """Resuelve y valida variante, servicio y material según el tipo de línea."""
    variante = _resolver_relacion(
        datos.get("variante"), VarianteProducto, "La variante indicada"
    )
    servicio = _resolver_relacion(
        datos.get("servicio"), Servicio, "El servicio indicado"
    )
    material = _resolver_relacion(
        datos.get("material"), Material, "El material indicado"
    )

    if tipo_linea == TipoLineaPedido.PRODUCTO:
        if variante is None:
            raise ValueError("La línea PRODUCTO exige una variante.")
        if servicio is not None or material is not None:
            raise ValueError("La línea PRODUCTO no admite servicio ni material.")
    elif tipo_linea == TipoLineaPedido.PRODUCTO_PERSONALIZADO:
        if variante is None or material is None:
            raise ValueError(
                "La línea PRODUCTO_PERSONALIZADO exige variante y material."
            )
        if servicio is not None:
            raise ValueError("La línea PRODUCTO_PERSONALIZADO no admite servicio.")
    else:
        if servicio is None:
            raise ValueError("La línea SERVICIO_PURO exige un servicio.")
        if variante is not None or material is not None:
            raise ValueError("La línea SERVICIO_PURO no admite variante ni material.")
    return variante, servicio, material


def _validar_medida_linea(datos):
    """Valida que medida_cantidad y unidad_medida_medida vengan juntas."""
    medida_cantidad = datos.get("medida_cantidad")
    unidad_medida_medida = _resolver_relacion(
        datos.get("unidad_medida_medida"),
        UnidadMedida,
        "La unidad de la medida indicada",
    )
    if (medida_cantidad is None) != (unidad_medida_medida is None):
        raise ValueError(
            "La medida exige cantidad y unidad juntas, o ninguna de las dos."
        )
    if medida_cantidad is not None:
        medida_cantidad = _a_decimal(medida_cantidad, "medida_cantidad")
        if medida_cantidad <= 0:
            raise ValueError("La medida debe ser un valor positivo.")
    return medida_cantidad, unidad_medida_medida


def _validar_datos_linea(datos, *, moneda_pedido):
    """Normaliza y valida la coherencia de una línea del pedido (RF-37).

    Recibe:
        datos: Diccionario con los campos de ``LineaPedido``.
        moneda_pedido: Moneda del pedido que debe respetar la línea.

    Retorna:
        Diccionario normalizado con instancias y ``Decimal`` resueltos.

    Lanza:
        ValueError si el tipo de línea, las relaciones o la medida no son
        coherentes con los ``CHECK`` de la base de datos.
    """
    if not isinstance(datos, dict):
        raise ValueError("Cada línea debe ser un diccionario de datos.")

    tipo_linea = datos.get("tipo_linea") or TipoLineaPedido.PRODUCTO
    if tipo_linea not in TipoLineaPedido.values:
        raise ValueError(
            f"Tipo de línea no admitido: {tipo_linea}. "
            f"Use uno de {tuple(TipoLineaPedido.values)}."
        )

    variante, servicio, material = _validar_destino_linea(datos, tipo_linea)
    unidad_medida = _resolver_relacion(
        datos.get("unidad_medida"),
        UnidadMedida,
        "La unidad de medida indicada",
    )
    medida_cantidad, unidad_medida_medida = _validar_medida_linea(datos)

    cantidad = _a_decimal(datos.get("cantidad"), "cantidad")
    if cantidad <= 0:
        raise ValueError("La cantidad de la línea debe ser positiva.")

    moneda = datos.get("moneda") or moneda_pedido
    _validar_moneda(moneda)
    if moneda != moneda_pedido:
        raise ValueError(
            "Todas las líneas deben usar la moneda del pedido " f"({moneda_pedido})."
        )

    precio = datos.get("precio_unitario")
    if precio is not None:
        precio = _a_decimal(precio, "precio_unitario")
        if precio < 0:
            raise ValueError("El precio unitario no puede ser negativo.")
        precio = precio.quantize(_CENTAVOS, rounding=ROUND_HALF_UP)

    nota = (datos.get("nota") or "").strip()
    if len(nota) > 300:
        raise ValueError("La nota de la línea no puede superar 300 caracteres.")

    return {
        "tipo_linea": tipo_linea,
        "variante": variante,
        "servicio": servicio,
        "material": material,
        "unidad_medida": unidad_medida,
        "medida_cantidad": medida_cantidad,
        "unidad_medida_medida": unidad_medida_medida,
        "cantidad": cantidad,
        "moneda": moneda,
        "precio_unitario": precio,
        "nota": nota,
    }


def _parametros_cotizacion(linea):
    """Extrae los parámetros de una línea normalizada para cotizarla."""
    return {
        "tipo_linea": linea["tipo_linea"],
        "variante": linea["variante"],
        "servicio": linea["servicio"],
        "material": linea["material"],
        "medida_cantidad": linea["medida_cantidad"],
        "unidad_medida_medida": linea["unidad_medida_medida"],
        "cantidad": linea["cantidad"],
        "moneda": linea["moneda"],
    }


def _cotizar_en_pricing(**parametros):
    """Hook desacoplado hacia la capa de servicios de ``pricing`` (RF-39).

    Recibe:
        **parametros: Tipo de línea, destino, material, medida, cantidad y
            moneda.

    Retorna:
        ``Cotizacion`` o un diccionario equivalente del dominio de precios.

    Lanza:
        ImportError si ``pricing.services`` aún no existe.
        NotImplementedError si el dominio todavía es un stub.
    """
    from backend.apps.pricing.services import cotizar_linea

    return cotizar_linea(**parametros)


def _normalizar_cotizacion(resultado):
    """Normaliza la respuesta de ``pricing`` a ``Cotizacion``.

    Recibe:
        resultado: ``Cotizacion``, diccionario o objeto con atributos.

    Retorna:
        Instancia ``Cotizacion`` validada y cuantizada.

    Lanza:
        ValueError si la respuesta no contiene un precio válido.
    """
    if isinstance(resultado, Cotizacion):
        return resultado

    if isinstance(resultado, dict):
        precio = resultado.get("precio_unitario", resultado.get("precio"))
        moneda = resultado.get("moneda")
        item_precio = resultado.get("item_precio")
    else:
        precio = getattr(resultado, "precio_unitario", None)
        moneda = getattr(resultado, "moneda", None)
        item_precio = getattr(resultado, "item_precio", None)

    if precio is None:
        raise ValueError("pricing no devolvió un precio unitario válido.")
    precio = _a_decimal(precio, "precio_unitario").quantize(
        _CENTAVOS, rounding=ROUND_HALF_UP
    )
    if precio < 0:
        raise ValueError("pricing devolvió un precio negativo.")
    _validar_moneda(moneda)
    return Cotizacion(
        precio_unitario=precio,
        moneda=moneda,
        item_precio=item_precio,
    )


def _puntuar_item(item, *, variante, material, medida_cantidad, unidad_medida_medida):
    """Puntúa un ítem de la matriz según su especificidad para la línea.

    Recibe:
        item: ``ItemMatrizPrecios`` candidato.
        variante, material, medida_cantidad, unidad_medida_medida: datos de
            la línea.

    Retorna:
        Puntaje entero (mayor = más específico) o ``None`` si el ítem no
        aplica a la línea.
    """
    if material is None and item.material_id is not None:
        return None
    if material is not None and item.material_id not in (None, material.pk):
        return None
    if medida_cantidad is None and item.medida_cantidad is not None:
        return None
    if medida_cantidad is not None and item.medida_cantidad is not None:
        misma_medida = (
            item.medida_cantidad == medida_cantidad
            and item.unidad_medida_medida_id == unidad_medida_medida.pk
        )
        if not misma_medida:
            return None

    puntos = 0
    if variante is not None and item.variante_id == variante.pk:
        puntos += 4
    if material is not None and item.material_id == material.pk:
        puntos += 8
    if medida_cantidad is not None and item.medida_cantidad is not None:
        puntos += 16
    return puntos


def _items_de_destino(*, variante, servicio):
    """Devuelve los ítems de la matriz que apuntan al destino de la línea.

    Recibe:
        variante: ``VarianteProducto`` de la línea, si aplica.
        servicio: ``Servicio`` de la línea, si aplica.

    Retorna:
        QuerySet de ``ItemMatrizPrecios`` activos para ese destino.
    """
    qs = ItemMatrizPrecios.objects.filter(activo=True)
    if variante is not None:
        return qs.filter(
            Q(variante=variante)
            | Q(
                producto_id=variante.producto_id,
                variante__isnull=True,
            )
        )
    if servicio is not None:
        return qs.filter(servicio=servicio)
    return qs.none()


def _cotizar_en_matriz(**parametros):
    """Calcula el precio desde ``ItemMatrizPrecios`` (fallback RF-39).

    Recibe:
        **parametros: Tipo de línea, destino, material, medida, cantidad y
            moneda.

    Retorna:
        ``Cotizacion`` con el ítem más específico o ``None`` si no hay
        coincidencia en la matriz.

    Lanza:
        ValueError si la matriz solo tiene precios en otra moneda.
    """
    variante = parametros["variante"]
    servicio = parametros["servicio"]
    material = parametros["material"]
    medida_cantidad = parametros["medida_cantidad"]
    unidad_medida_medida = parametros["unidad_medida_medida"]
    moneda = parametros["moneda"]

    items_destino = _items_de_destino(variante=variante, servicio=servicio)
    qs = items_destino.filter(moneda=moneda)

    candidatos = []
    for item in qs:
        puntos = _puntuar_item(
            item,
            variante=variante,
            material=material,
            medida_cantidad=medida_cantidad,
            unidad_medida_medida=unidad_medida_medida,
        )
        if puntos is not None:
            candidatos.append((puntos, item.actualizado_en, item.pk, item))
    if not candidatos:
        otra_moneda = (
            items_destino.exclude(moneda=moneda)
            .values_list("moneda", flat=True)
            .first()
        )
        if otra_moneda is not None:
            raise ValueError(
                "La matriz solo tiene precios en "
                f"{otra_moneda} para este ítem; el pedido usa "
                f"{moneda}."
            )
        return None

    _, _, _, item = max(candidatos, key=lambda tupla: tupla[:3])
    precio = (
        item.precio_base * item.porcentaje_margen * (Decimal("1") + item.porcentaje_iva)
    ).quantize(_CENTAVOS, rounding=ROUND_HALF_UP)
    return Cotizacion(
        precio_unitario=precio,
        moneda=item.moneda,
        item_precio=item,
    )


def _cotizar_linea(linea):
    """Cotiza una línea normalizada usando ``pricing`` o el fallback local.

    Recibe:
        linea: Diccionario normalizado de ``_validar_datos_linea``.

    Retorna:
        ``Cotizacion`` o ``None`` si no hay precio disponible.
    """
    parametros = _parametros_cotizacion(linea)
    try:
        resultado = _cotizar_en_pricing(**parametros)
    except (ImportError, NotImplementedError):
        resultado = None
    if resultado is not None:
        return _normalizar_cotizacion(resultado)
    return _cotizar_en_matriz(**parametros)


def _precio_de_linea(linea, *, permitir_precio_manual):
    """Resuelve el precio definitivo de una línea y su ítem de origen.

    Recibe:
        linea: Diccionario normalizado de ``_validar_datos_linea``.
        permitir_precio_manual: Si ``True``, respeta el precio explícito
            enviado por el usuario; si no, exige que coincida con la
            cotización vigente (RF-39).

    Retorna:
        ``Cotizacion`` con el precio a persistir.

    Lanza:
        ValueError si no hay precio, si la moneda no coincide o si el
        precio manual requiere autorización.
    """
    precio_manual = linea["precio_unitario"]
    if precio_manual is not None and permitir_precio_manual:
        return Cotizacion(
            precio_unitario=precio_manual,
            moneda=linea["moneda"],
            item_precio=None,
        )

    cotizacion = _cotizar_linea(linea)
    if cotizacion is None:
        raise ValueError(
            "No hay un precio en la matriz para esta línea "
            f"({linea['variante'] or linea['servicio']})."
        )
    if cotizacion.moneda != linea["moneda"]:
        raise ValueError(
            "El precio de la matriz está en "
            f"{cotizacion.moneda}, pero el pedido usa "
            f"{linea['moneda']}."
        )
    if precio_manual is not None and precio_manual != cotizacion.precio_unitario:
        raise ValueError(
            "El precio manual difiere de la matriz y requiere el permiso "
            "sales.pedido.modificar_precio."
        )
    return cotizacion


def _crear_lineas(pedido, lineas, *, permitir_precio_manual=True):
    """Crea las líneas activas de un pedido y devuelve las instancias.

    Recibe:
        pedido: ``PedidoVenta`` destino.
        lineas: Lista de diccionarios con los datos de cada línea.
        permitir_precio_manual: Si se acepta el precio explícito enviado.

    Retorna:
        Lista de ``LineaPedido`` creadas.

    Lanza:
        ValueError si no hay líneas o alguna no es válida.
    """
    if not isinstance(lineas, (list, tuple)) or not lineas:
        raise ValueError("El pedido debe tener al menos una línea.")

    creadas = []
    for datos in lineas:
        linea = _validar_datos_linea(datos, moneda_pedido=pedido.moneda)
        cotizacion = _precio_de_linea(
            linea, permitir_precio_manual=permitir_precio_manual
        )
        creadas.append(
            LineaPedido.objects.create(
                pedido_venta=pedido,
                tipo_linea=linea["tipo_linea"],
                variante=linea["variante"],
                servicio=linea["servicio"],
                material=linea["material"],
                unidad_medida=linea["unidad_medida"],
                medida_cantidad=linea["medida_cantidad"],
                unidad_medida_medida=linea["unidad_medida_medida"],
                cantidad=linea["cantidad"],
                precio_unitario=cotizacion.precio_unitario,
                moneda=linea["moneda"],
                item_precio=cotizacion.item_precio,
                nota=linea["nota"],
            )
        )
    return creadas


def _total_de_pedido(pedido):
    """Calcula el total del pedido sumando sus líneas activas.

    Recibe:
        pedido: ``PedidoVenta`` con líneas persistidas.

    Retorna:
        ``Decimal`` cuantizado a dos decimales.
    """
    total = sum(
        (
            linea.cantidad * linea.precio_unitario
            for linea in pedido.lineas.filter(activo=True)
        ),
        Decimal("0"),
    )
    return total.quantize(_CENTAVOS, rounding=ROUND_HALF_UP)


def _guardar_total(pedido):
    """Recalcula y persiste ``PedidoVenta.total`` de forma atómica."""
    pedido.total = _total_de_pedido(pedido)
    pedido.save(update_fields=["total", "actualizado_en"])
    return pedido.total


# ============================================================
# Helpers de auditoría y estado
# ============================================================


def _registrar_evento_auditoria(
    *,
    usuario,
    local,
    accion,
    entidad_id,
    entidad="PedidoVenta",
    datos_antes=None,
    datos_despues=None,
):
    """Registra un evento en ``audit`` mediante un hook desacoplado (RF-43).

    Recibe:
        usuario: Usuario autenticado que ejecuta la acción.
        local: ``Local`` donde ocurre el evento.
        accion: Valor de ``AccionAuditoria``.
        entidad_id: ID de la entidad auditada.
        entidad: Nombre de la entidad auditada (por defecto ``PedidoVenta``).
        datos_antes: Diccionario con el estado previo.
        datos_despues: Diccionario con el estado posterior.

    Nota:
        Mientras ``audit.services`` no exista (Hito 2 de Angel Medina),
        el hook no hace nada y no bloquea la operación de ventas.
    """
    try:
        from backend.apps.audit.services import registrar_evento
    except ImportError:
        return
    try:
        registrar_evento(
            modulo="sales",
            usuario=usuario,
            local=local,
            accion=accion,
            entidad=entidad,
            entidad_id=entidad_id,
            datos_antes=datos_antes,
            datos_despues=datos_despues,
        )
    except NotImplementedError:
        return


def _auditar_transicion(pedido, usuario, estado_antes):
    """Audita un cambio de estado del pedido con su antes/después."""
    _registrar_evento_auditoria(
        usuario=usuario,
        local=pedido.local,
        accion=AccionAuditoria.UPDATE,
        entidad_id=pedido.pk,
        datos_antes={"estado": estado_antes},
        datos_despues={"estado": pedido.estado},
    )


def _pedido_bloqueado(pedido):
    """Reobtiene el pedido con bloqueo de fila para operar sin carreras."""
    return PedidoVenta.objects.select_for_update().get(pk=pedido.pk)


def _exigir_estado(pedido, permitidos, accion):
    """Valida que el pedido esté en uno de los estados permitidos.

    Recibe:
        pedido: ``PedidoVenta`` a validar.
        permitidos: Tupla de estados de origen válidos.
        accion: Descripción de la transición intentada.

    Lanza:
        ValueError si el estado actual no permite la transición.
    """
    if pedido.estado not in permitidos:
        raise ValueError(
            f"No se puede {accion} un pedido en estado "
            f"{pedido.get_estado_display()}."
        )


# ============================================================
# API pública de pedidos
# ============================================================


def listar_pedidos(
    usuario, *, local=None, vista=None, estado=None, cliente=None, search=None
):
    """Lista pedidos visibles para el usuario según alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        local: ``Local`` opcional para filtrar (validado con scope).
        vista: ``"abiertos"`` (cotizado..listo) o ``"ventas"``
            (entregado/facturado).
        estado: Estado puntual de ``EstadoPedido``.
        cliente: Instancia o ID de ``Cliente`` opcional.
        search: Término de búsqueda por código o nombre/RIF del cliente.

    Retorna:
        QuerySet de ``PedidoVenta`` ordenado por ``-creado_en``.

    Lanza:
        PermissionDenied si no opera el local pedido.
        ValueError si la vista o el estado no están admitidos.
    """
    qs = PedidoVenta.objects.filter(
        local__in=locales_operables(usuario), activo=True
    ).select_related("cliente", "local", "vendedor")

    if local is not None:
        if not acceso_local_permitido(usuario, local):
            raise PermissionDenied(
                f"Sin acceso al local {local.codigo} para consultar pedidos."
            )
        qs = qs.filter(local=local)

    if vista is not None:
        if vista not in _VISTAS_PEDIDOS:
            raise ValueError(
                f"Vista no admitida: {vista}. " f"Use una de {tuple(_VISTAS_PEDIDOS)}."
            )
        qs = qs.filter(estado__in=_VISTAS_PEDIDOS[vista])

    if estado is not None:
        if estado not in EstadoPedido.values:
            raise ValueError(
                f"Estado no admitido: {estado}. "
                f"Use uno de {tuple(EstadoPedido.values)}."
            )
        qs = qs.filter(estado=estado)

    if cliente is not None:
        qs = qs.filter(cliente=_resolver_cliente(cliente))

    if search:
        termino = search.strip()
        if termino:
            qs = qs.filter(
                Q(codigo__icontains=termino)
                | Q(cliente__nombre__icontains=termino)
                | Q(cliente__rif__icontains=termino)
            )

    return qs


def obtener_pedido(usuario, pedido_id):
    """Obtiene el detalle de un pedido validando alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        pedido_id: Identificador primario del ``PedidoVenta``.

    Retorna:
        Instancia ``PedidoVenta`` con líneas, cobros y facturas
        precargadas.

    Lanza:
        ``PedidoVenta.DoesNotExist`` si no existe.
        PermissionDenied si el pedido pertenece a un local no operable.
    """
    qs = PedidoVenta.objects.select_related(
        "cliente", "local", "vendedor"
    ).prefetch_related(
        Prefetch(
            "lineas",
            queryset=LineaPedido.objects.filter(activo=True),
        ),
        Prefetch(
            "cobros",
            queryset=Cobro.objects.filter(activo=True),
        ),
        Prefetch(
            "facturas",
            queryset=Factura.objects.filter(activo=True),
        ),
    )
    pedido = qs.get(pk=pedido_id)
    _validar_alcance(usuario, pedido.local, accion="consultar pedidos")
    return pedido


@transaction.atomic
def crear_pedido(
    usuario,
    *,
    cliente,
    local,
    lineas,
    moneda="USD",
    vendedor=None,
    fecha_compromiso=None,
):
    """Crea un ``PedidoVenta`` en estado ``COTIZADO`` con sus líneas.

    Recibe:
        usuario: Usuario autenticado.
        cliente: Instancia ``Cliente`` o su PK.
        local: Instancia ``Local`` donde se registra la venta.
        lineas: Lista de diccionarios con datos de cada ``LineaPedido``.
        moneda: ``"USD"`` o ``"VES"``.
        vendedor: Instancia ``hr.Trabajador`` opcional.
        fecha_compromiso: Fecha estimada opcional.

    Retorna:
        Instancia ``PedidoVenta`` creada con ``total`` calculado.

    Lanza:
        PermissionDenied sin alcance sobre el local.
        ValueError si los datos o las líneas no son válidos.
    """
    _validar_alcance(usuario, local, accion="registrar pedidos")
    _validar_moneda(moneda)
    cliente = _resolver_cliente(cliente)
    vendedor = _resolver_vendedor(vendedor, usuario=usuario)

    if not isinstance(lineas, (list, tuple)) or not lineas:
        raise ValueError("El pedido debe tener al menos una línea.")

    codigo = ContadorCorrelativo.obtener_siguiente(
        TipoComprobante.PRESUPUESTO,
        local,
        prefijo=f"PRE-{local.codigo}"[:10],
    )
    pedido = PedidoVenta.objects.create(
        codigo=codigo,
        cliente=cliente,
        local=local,
        estado=EstadoPedido.COTIZADO,
        moneda=moneda,
        vendedor=vendedor,
        fecha_compromiso=fecha_compromiso,
    )
    _crear_lineas(pedido, lineas)
    _guardar_total(pedido)
    _registrar_evento_auditoria(
        usuario=usuario,
        local=local,
        accion=AccionAuditoria.INSERT,
        entidad_id=pedido.pk,
        datos_despues={
            "codigo": pedido.codigo,
            "estado": pedido.estado,
            "total": str(pedido.total),
        },
    )
    return pedido


def _actualizar_lineas(pedido, lineas, usuario):
    """Actualiza las líneas del pedido según su estado (RF-37, RF-39).

    En ``COTIZADO`` reemplaza el conjunto de líneas activas. Después de
    confirmar solo admite cambios de ``precio_unitario`` por ID de línea,
    y exige el permiso ``sales.pedido.modificar_precio``.

    Recibe:
        pedido: ``PedidoVenta`` bloqueado.
        lineas: Lista de diccionarios de líneas.
        usuario: Usuario autenticado que ejecuta el cambio.

    Lanza:
        ValueError si el pedido no admite la edición solicitada.
    """
    if pedido.estado == EstadoPedido.COTIZADO:
        pedido.lineas.filter(activo=True).update(activo=False)
        _crear_lineas(pedido, lineas)
        return

    if usuario is None or not usuario_tiene_permiso(
        usuario, PermisoVentas.PEDIDO_MODIFICAR_PRECIO
    ):
        raise ValueError(
            "Solo un gerente o administrador puede reautorizar precios "
            "después de confirmar el pedido."
        )

    for datos in lineas:
        if not isinstance(datos, dict) or "id" not in datos:
            raise ValueError(
                "Después de confirmar solo se admite cambiar el precio "
                "por ID de línea."
            )
        permitidos = {"id", "precio_unitario"}
        sobrantes = set(datos) - permitidos
        if sobrantes:
            raise ValueError(
                "Campos no admitidos en la reautorización de precio: "
                f"{', '.join(sorted(sobrantes))}."
            )
        linea = pedido.lineas.filter(pk=datos["id"], activo=True).first()
        if linea is None:
            raise ValueError(f"La línea {datos['id']} no pertenece al pedido.")
        precio = _a_decimal(datos["precio_unitario"], "precio_unitario")
        if precio < 0:
            raise ValueError("El precio unitario no puede ser negativo.")
        linea.precio_unitario = precio.quantize(_CENTAVOS, rounding=ROUND_HALF_UP)
        linea.save(update_fields=["precio_unitario", "actualizado_en"])


def _aplicar_campos_cabecera(pedido, datos, lineas):
    """Aplica campos editables de cabecera y valida moneda/sobrantes."""
    if "cliente" in datos:
        pedido.cliente = _resolver_cliente(datos.pop("cliente"))
    if "vendedor" in datos:
        pedido.vendedor = _resolver_vendedor(datos.pop("vendedor"), derivar=False)
    if "fecha_compromiso" in datos:
        pedido.fecha_compromiso = datos.pop("fecha_compromiso")
    if "moneda" in datos:
        nueva_moneda = _validar_moneda(datos.pop("moneda"))
        if (
            nueva_moneda != pedido.moneda
            and lineas is None
            and pedido.lineas.filter(activo=True).exists()
        ):
            raise ValueError("Cambiar la moneda requiere reemplazar las líneas.")
        pedido.moneda = nueva_moneda

    if datos:
        raise ValueError(
            "Campos no admitidos en la actualización: " f"{', '.join(sorted(datos))}."
        )


@transaction.atomic
def actualizar_pedido(pedido, *, datos, usuario=None):
    """Actualiza cabecera o líneas de un pedido antes de facturar.

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        datos: Diccionario de campos/líneas a actualizar.
        usuario: Usuario autenticado que ejecuta el cambio.

    Retorna:
        Instancia ``PedidoVenta`` actualizada.

    Lanza:
        PermissionDenied sin alcance sobre el local.
        ValueError si el pedido no es editable o los datos no son válidos.
    """
    pedido = _pedido_bloqueado(pedido)
    _validar_alcance(usuario, pedido.local, accion="modificar pedidos")
    if pedido.estado in _ESTADOS_SIN_EDICION:
        raise ValueError(
            f"No se puede modificar un pedido en estado "
            f"{pedido.get_estado_display()}."
        )
    if not isinstance(datos, dict):
        raise ValueError("Los datos a actualizar deben ser un diccionario.")

    datos = dict(datos)
    lineas = datos.pop("lineas", None)
    _aplicar_campos_cabecera(pedido, datos, lineas)

    if lineas is not None:
        _actualizar_lineas(pedido, lineas, usuario)
    pedido.save()
    _guardar_total(pedido)
    return pedido


@transaction.atomic
def confirmar_pedido(pedido, *, usuario=None):
    """Pasa un pedido de ``COTIZADO`` a ``CONFIRMADO`` y bloquea precios.

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PedidoVenta`` confirmada con ``confirmado_en``.

    Lanza:
        PermissionDenied sin alcance sobre el local.
        ValueError si el estado o las líneas no permiten confirmar.
    """
    pedido = _pedido_bloqueado(pedido)
    _validar_alcance(usuario, pedido.local, accion="confirmar pedidos")
    _exigir_estado(pedido, (EstadoPedido.COTIZADO,), "confirmar")
    if not pedido.lineas.filter(activo=True).exists():
        raise ValueError("El pedido debe tener al menos una línea activa.")

    estado_antes = pedido.estado
    pedido.estado = EstadoPedido.CONFIRMADO
    pedido.confirmado_en = timezone.now()
    pedido.save(update_fields=["estado", "confirmado_en", "actualizado_en"])
    _auditar_transicion(pedido, usuario, estado_antes)
    return pedido


@transaction.atomic
def enviar_a_produccion(pedido, *, usuario=None):
    """Pasa un pedido de ``CONFIRMADO`` a ``EN_PRODUCCION``.

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PedidoVenta`` actualizada.

    Lanza:
        PermissionDenied sin alcance sobre el local.
        ValueError si el estado no permite la transición.
    """
    pedido = _pedido_bloqueado(pedido)
    _validar_alcance(usuario, pedido.local, accion="enviar a producción")
    _exigir_estado(pedido, (EstadoPedido.CONFIRMADO,), "enviar a producción")

    estado_antes = pedido.estado
    pedido.estado = EstadoPedido.EN_PRODUCCION
    pedido.save(update_fields=["estado", "actualizado_en"])
    _auditar_transicion(pedido, usuario, estado_antes)
    return pedido


@transaction.atomic
def marcar_pedido_listo(pedido, *, usuario=None):
    """Marca un pedido ``CONFIRMADO`` o ``EN_PRODUCCION`` como ``LISTO``.

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PedidoVenta`` en estado ``LISTO``.

    Lanza:
        PermissionDenied sin alcance sobre el local.
        ValueError si el estado no permite la transición.
    """
    pedido = _pedido_bloqueado(pedido)
    _validar_alcance(usuario, pedido.local, accion="marcar pedidos listos")
    _exigir_estado(
        pedido,
        (EstadoPedido.CONFIRMADO, EstadoPedido.EN_PRODUCCION),
        "marcar listo",
    )

    estado_antes = pedido.estado
    pedido.estado = EstadoPedido.LISTO
    pedido.save(update_fields=["estado", "actualizado_en"])
    _auditar_transicion(pedido, usuario, estado_antes)
    return pedido


def marcar_pedido_listo_desde_produccion(pedido_id, *, usuario=None):
    """Fachada invocada por ``production`` al cerrar una orden asociada.

    Recibe:
        pedido_id: ID del ``PedidoVenta`` referenciado por
            ``OrdenProduccion``.
        usuario: Usuario que cierra la orden (opcional).

    Retorna:
        Instancia ``PedidoVenta`` actualizada, la misma si ya estaba
        ``LISTO``, o ``None`` si no aplica.
    """
    pedido = PedidoVenta.objects.filter(pk=pedido_id, activo=True).first()
    if pedido is None:
        return None
    if pedido.estado in (
        EstadoPedido.ANULADO,
        EstadoPedido.ENTREGADO,
        EstadoPedido.FACTURADO,
    ):
        return None
    if pedido.estado == EstadoPedido.LISTO:
        return pedido
    if pedido.estado not in (
        EstadoPedido.CONFIRMADO,
        EstadoPedido.EN_PRODUCCION,
    ):
        return None
    return marcar_pedido_listo(pedido, usuario=usuario)


@transaction.atomic
def marcar_entregado(pedido, *, usuario=None):
    """Pasa un pedido de ``LISTO`` a ``ENTREGADO``.

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PedidoVenta`` en estado ``ENTREGADO``.

    Lanza:
        PermissionDenied sin alcance sobre el local.
        ValueError si el estado no permite la transición.
    """
    pedido = _pedido_bloqueado(pedido)
    _validar_alcance(usuario, pedido.local, accion="entregar pedidos")
    _exigir_estado(pedido, (EstadoPedido.LISTO,), "marcar entregado")

    estado_antes = pedido.estado
    pedido.estado = EstadoPedido.ENTREGADO
    pedido.save(update_fields=["estado", "actualizado_en"])
    _auditar_transicion(pedido, usuario, estado_antes)
    return pedido


@transaction.atomic
def anular_pedido(pedido, *, motivo, usuario=None):
    """Anula un pedido exigiendo motivo y validando facturas (RF-43).

    Recibe:
        pedido: Instancia ``PedidoVenta``.
        motivo: Justificación obligatoria no vacía.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``PedidoVenta`` en estado ``ANULADO``.

    Lanza:
        PermissionDenied sin alcance sobre el local.
        ValueError si el motivo está vacío, el pedido ya está anulado o
        tiene una factura activa.
    """
    pedido = _pedido_bloqueado(pedido)
    _validar_alcance(usuario, pedido.local, accion="anular pedidos")
    motivo = (motivo or "").strip()
    if not motivo:
        raise ValueError("Debe indicar el motivo de anulación.")
    if len(motivo) > 200:
        raise ValueError("El motivo de anulación no puede superar 200 caracteres.")
    if pedido.estado == EstadoPedido.ANULADO:
        raise ValueError("El pedido ya está anulado.")
    if pedido.facturas.filter(estado=EstadoFactura.EMITIDA, activo=True).exists():
        raise ValueError(
            "El pedido tiene una factura activa; anule la factura primero."
        )

    estado_antes = pedido.estado
    pedido.estado = EstadoPedido.ANULADO
    pedido.motivo_anulacion = motivo
    pedido.save(update_fields=["estado", "motivo_anulacion", "actualizado_en"])
    _registrar_evento_auditoria(
        usuario=usuario,
        local=pedido.local,
        accion=AccionAuditoria.UPDATE,
        entidad_id=pedido.pk,
        datos_antes={"estado": estado_antes},
        datos_despues={
            "estado": pedido.estado,
            "motivo_anulacion": pedido.motivo_anulacion,
        },
    )
    return pedido
