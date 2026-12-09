"""Servicios del modulo recursos humanos (RF-48).

Concentra las reglas de negocio de trabajadores y de su asignacion
multi-local: unicidad del vinculo con ``Usuario``, reactivacion de
asignaciones dadas de baja y mantenimiento del unico local principal.
"""

from django.db import transaction
from rest_framework.exceptions import ValidationError

from backend.apps.hr.models import Trabajador, TrabajadorLocal


def _validar_usuario_vinculado(trabajador, usuario):
    """Evita que un usuario del sistema se vincule a dos trabajadores."""
    if usuario is None:
        return

    consulta = Trabajador.objects.filter(usuario=usuario)
    if trabajador is not None:
        consulta = consulta.exclude(pk=trabajador.pk)

    if consulta.exists():
        raise ValidationError(
            {"usuario": ["Ese usuario ya esta vinculado a otro trabajador."]}
        )


def _demover_principales(trabajador, excluir=None):
    """Quita la marca principal a las asignaciones del trabajador."""
    consulta = TrabajadorLocal.objects.filter(
        trabajador=trabajador, es_principal=True
    )
    if excluir is not None:
        consulta = consulta.exclude(pk=excluir.pk)

    for asignacion in consulta:
        asignacion.es_principal = False
        asignacion.save(update_fields=["es_principal", "actualizado_en"])


def _asegurar_principal(trabajador, preferida=None, excluir=None):
    """Garantiza exactamente un local principal entre las asignaciones activas."""
    activas = list(
        TrabajadorLocal.objects.filter(
            trabajador=trabajador, activo=True
        ).order_by("id")
    )
    if not activas:
        return None

    principales = [asignacion for asignacion in activas if asignacion.es_principal]
    if len(principales) == 1:
        return principales[0]

    candidatas = [
        asignacion
        for asignacion in activas
        if excluir is None or asignacion.pk != excluir.pk
    ]
    if not candidatas:
        candidatas = activas

    objetivo = preferida if preferida in candidatas else candidatas[0]
    _demover_principales(trabajador, excluir=objetivo)

    if not objetivo.es_principal:
        objetivo.es_principal = True
        objetivo.save(update_fields=["es_principal", "actualizado_en"])

    return objetivo


def crear_trabajador(datos, local_inicial=None):
    """Crea un trabajador y, si se indica, lo asigna a un local inicial.

    Recibe un diccionario validado y opcionalmente el local del gerente
    que realiza el alta. Retorna la instancia creada.
    """
    datos = dict(datos)
    _validar_usuario_vinculado(None, datos.get("usuario"))

    with transaction.atomic():
        trabajador = Trabajador.objects.create(**datos)
        if local_inicial is not None:
            crear_asignacion(
                {
                    "trabajador": trabajador,
                    "local": local_inicial,
                    "es_principal": True,
                }
            )

    return trabajador


def actualizar_trabajador(trabajador, datos):
    """Actualiza los datos de un trabajador.

    Recibe la instancia y un diccionario validado. Retorna la instancia
    actualizada.
    """
    datos = dict(datos)
    _validar_usuario_vinculado(
        trabajador, datos.get("usuario", trabajador.usuario)
    )

    for campo, valor in datos.items():
        setattr(trabajador, campo, valor)

    trabajador.save()
    return trabajador


def dar_de_baja_trabajador(trabajador):
    """Aplica borrado logico a un trabajador."""
    trabajador.activo = False
    trabajador.save(update_fields=["activo", "actualizado_en"])
    return trabajador


def reactivar_trabajador(trabajador):
    """Reactiva un trabajador dado de baja."""
    trabajador.activo = True
    trabajador.save(update_fields=["activo", "actualizado_en"])
    return trabajador


def marcar_principal(asignacion):
    """Marca una asignacion como local principal del trabajador."""
    if not asignacion.activo:
        raise ValidationError(
            {"detail": "No se puede marcar como principal una asignacion inactiva."}
        )

    with transaction.atomic():
        _demover_principales(asignacion.trabajador, excluir=asignacion)
        if not asignacion.es_principal:
            asignacion.es_principal = True
            asignacion.save(
                update_fields=["es_principal", "actualizado_en"]
            )

    return asignacion


def crear_asignacion(datos):
    """Crea o reactiva la asignacion de un trabajador a un local.

    Recibe un diccionario validado. Si existe una asignacion inactiva
    para el mismo par trabajador-local, la reactiva en lugar de fallar
    por la restriccion unica.
    """
    datos = dict(datos)
    trabajador = datos["trabajador"]
    local = datos["local"]
    es_principal = datos.get("es_principal", False)

    if not trabajador.activo:
        raise ValidationError(
            {"trabajador": ["El trabajador esta dado de baja."]}
        )

    with transaction.atomic():
        if es_principal:
            _demover_principales(trabajador)

        asignacion = TrabajadorLocal.objects.filter(
            trabajador=trabajador, local=local
        ).first()

        if asignacion is not None:
            if asignacion.activo:
                raise ValidationError(
                    {
                        "non_field_errors": [
                            "El trabajador ya esta asignado a ese local."
                        ]
                    }
                )
            asignacion.activo = True
            asignacion.es_principal = es_principal
            asignacion.save(
                update_fields=["activo", "es_principal", "actualizado_en"]
            )
        else:
            asignacion = TrabajadorLocal.objects.create(
                trabajador=trabajador,
                local=local,
                es_principal=es_principal,
            )

        _asegurar_principal(
            trabajador,
            preferida=asignacion if es_principal else None,
        )

    asignacion.refresh_from_db()
    return asignacion


def actualizar_asignacion(asignacion, datos):
    """Actualiza una asignacion; solo se permite cambiar ``es_principal``."""
    if "es_principal" not in datos:
        return asignacion

    if datos["es_principal"]:
        return marcar_principal(asignacion)

    with transaction.atomic():
        asignacion.es_principal = False
        asignacion.save(update_fields=["es_principal", "actualizado_en"])
        _asegurar_principal(asignacion.trabajador, excluir=asignacion)

    asignacion.refresh_from_db()
    return asignacion


def dar_de_baja_asignacion(asignacion):
    """Aplica borrado logico y promueve otro local principal si hace falta."""
    with transaction.atomic():
        asignacion.activo = False
        asignacion.es_principal = False
        asignacion.save(
            update_fields=["activo", "es_principal", "actualizado_en"]
        )
        _asegurar_principal(asignacion.trabajador)

    asignacion.refresh_from_db()
    return asignacion
