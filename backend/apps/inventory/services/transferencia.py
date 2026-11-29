"""Ciclo de vida de las guías de transferencia entre locales (RF-21).

Dominio de Luis. Implementación en el Hito 1; las firmas públicas
quedan definidas aquí desde el Hito 0 como contrato para el equipo.
"""

from django.db.models import QuerySet

from backend.apps.inventory.models import GuiaTransferencia


def listar_guias(usuario, *, estado=None, local=None, fecha_desde=None,
                 fecha_hasta=None) -> QuerySet:
    """Devuelve las guías visibles por el usuario con sus filtros (RF-21)."""
    raise NotImplementedError(
        "Pendiente: services/transferencia.py — Luis (Hito 1)."
    )


def crear_guia(*, local_origen, local_destino, lineas, usuario=None) -> GuiaTransferencia:
    """Crea una guía en estado BORRADOR con código de seguimiento único.

    Recibe:
        local_origen: local que despacha.
        local_destino: local que recibirá (distinto del origen).
        lineas: lista de dicts con ``lote`` o ``variante`` (XOR),
            ``cantidad`` y ``unidad_medida``.
        usuario: reservado para la bitácora (Hito 2).

    Retorna:
        La ``GuiaTransferencia`` creada.
    """
    raise NotImplementedError(
        "Pendiente: services/transferencia.py — Luis (Hito 1)."
    )


def despachar(guia, *, usuario=None) -> GuiaTransferencia:
    """Despacha la guía: pasa a EN_TRANSITO y genera las salidas en el
    local origen vía ``salida_de_stock()`` (RF-21).

    Retorna:
        La ``GuiaTransferencia`` actualizada.
    """
    raise NotImplementedError(
        "Pendiente: services/transferencia.py — Luis (Hito 1)."
    )


def recibir(guia, *, cantidades=None, usuario=None) -> GuiaTransferencia:
    """Recibe la guía en el local destino: genera las entradas y, para
    materiales continuos, crea el lote nuevo vía ``crear_lote()`` (RF-21).

    Recibe:
        cantidades: dict opcional ``{linea_id: cantidad_recibida}`` para
            recepción parcial.

    Retorna:
        La ``GuiaTransferencia`` actualizada a RECIBIDA.
    """
    raise NotImplementedError(
        "Pendiente: services/transferencia.py — Luis (Hito 1)."
    )


def rechazar(guia, *, motivo, usuario=None) -> GuiaTransferencia:
    """Rechaza la guía: revierte las salidas y retorna el stock al
    origen (RF-21).

    Retorna:
        La ``GuiaTransferencia`` actualizada a RECHAZADA.
    """
    raise NotImplementedError(
        "Pendiente: services/transferencia.py — Luis (Hito 1)."
    )
