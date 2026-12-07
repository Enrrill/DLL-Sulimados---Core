"""Servicios del catálogo maestro (RF-10).

Concentra la lógica de negocio que no pertenece ni a las vistas ni a los
serializadores:

- ``crear``: reactiva una entidad dada de baja si se vuelve a crear con la
  misma clave única. Evita el choque con los índices únicos de la base de
  datos después de un borrado lógico.
- ``dar_de_baja``: borrado lógico mediante ``ActivoMixin``; nunca elimina
  filas referenciadas por inventario, compras o producción.
"""

from backend.apps.catalog.models import (
    Categoria,
    Material,
    Producto,
    Subcategoria,
    Talla,
    UnidadMedida,
    VarianteProducto,
)

# Clave única que identifica a cada entidad del catálogo. Un registro con la
# misma clave y ``activo=False`` se reactiva al volver a crearlo.
CLAVES_UNICAS = {
    Categoria: ("nombre", "tipo"),
    Subcategoria: ("categoria", "nombre"),
    UnidadMedida: ("codigo",),
    Talla: ("codigo",),
    Material: ("codigo",),
    Producto: ("codigo",),
    VarianteProducto: ("sku",),
}


def crear(serializer):
    """Crea la entidad o reactiva la existente dada de baja.

    Recibe:
        Un ``ModelSerializer`` ya validado (``serializer.is_valid()``).

    Retorna:
        La instancia creada o reactivada.
    """
    modelo = serializer.Meta.model
    campos = CLAVES_UNICAS.get(modelo)

    if campos:
        filtros = {
            campo: serializer.validated_data.get(campo) for campo in campos
        }
        if all(valor is not None for valor in filtros.values()):
            inactiva = modelo.objects.filter(activo=False, **filtros).first()
            if inactiva is not None:
                for campo, valor in serializer.validated_data.items():
                    setattr(inactiva, campo, valor)
                inactiva.activo = True
                inactiva.save()
                serializer.instance = inactiva
                return inactiva

    return serializer.save()


def dar_de_baja(instancia):
    """Aplica borrado lógico a una entidad del catálogo.

    Recibe:
        Instancia de cualquier modelo del catálogo con ``ActivoMixin``.

    Retorna:
        La misma instancia con ``activo=False``.
    """
    instancia.activo = False
    instancia.save(update_fields=["activo", "actualizado_en"])
    return instancia
