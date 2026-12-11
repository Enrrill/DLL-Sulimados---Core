"""Servicios de consumo de material y desperdicio por paso (RF-32, RF-34).

Dominio de Gaby: descuento por medición sobre ``Lote`` o ``Stock`` (XOR)
integrando la fachada de ``backend.apps.inventory.services``.
"""


def listar_consumos(usuario, *, paso=None, orden_produccion=None, tipo=None):
    """Lista consumos y desperdicios visibles según alcance multi-local.

    Recibe:
        usuario: Usuario autenticado.
        paso: Instancia o ID de ``PasoProduccion``.
        orden_produccion: Instancia o ID de ``OrdenProduccion``.
        tipo: ``"USO"`` o ``"DESPERDICIO"``.

    Retorna:
        QuerySet de ``ConsumoMaterial``.
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar listar_consumos.")


def registrar_consumo(
    paso,
    *,
    cantidad_consumida,
    unidad_medida,
    lote=None,
    stock=None,
    tipo="USO",
    motivo_desperdicio="",
    usuario=None,
):
    """Registra consumo útil o desperdicio de material en un paso en proceso.

    Recibe:
        paso: Instancia ``PasoProduccion`` en estado ``EN_PROCESO``.
        cantidad_consumida: Cantidad positiva medida.
        unidad_medida: Instancia ``catalog.UnidadMedida``.
        lote: Instancia ``inventory.Lote`` (excluyente con ``stock``).
        stock: Instancia ``inventory.Stock`` (excluyente con ``lote``).
        tipo: ``"USO"`` o ``"DESPERDICIO"``.
        motivo_desperdicio: Obligatorio cuando ``tipo == "DESPERDICIO"``.
        usuario: Usuario autenticado.

    Retorna:
        Instancia ``ConsumoMaterial`` creada.
    """
    raise NotImplementedError("Hito 1 (Gaby): implementar registrar_consumo.")
