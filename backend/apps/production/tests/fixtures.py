"""Fixtures compartidas de las pruebas de producción (RF-30 a RF-35)."""

from decimal import Decimal

from backend.apps.catalog.choices import TipoCategoria
from backend.apps.catalog.models import (
    Categoria,
    Material,
    Producto,
    UnidadMedida,
    VarianteProducto,
)
from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario
from backend.apps.hr.choices import CargoTrabajador
from backend.apps.hr.models import Trabajador
from backend.apps.inventory.models import Lote, Stock
from backend.apps.production import services
from backend.apps.production.choices import (
    EstadoPasoProduccion,
    TipoMaquina,
    TipoPaso,
)
from backend.apps.production.models import (
    Maquina,
    OrdenProduccion,
    PasoProduccion,
)


class ProduccionFixturesMixin:
    """Escenario base: 2 locales, usuarios por rol, catálogo e inventario."""

    @classmethod
    def setUpTestData(cls):
        """Datos inmutables para todas las pruebas."""
        cls.local_l1 = Local.objects.create(codigo="L01", nombre="Local 1")
        cls.local_l2 = Local.objects.create(codigo="L02", nombre="Local 2")
        cls.admin = Usuario.objects.create_superuser(
            nombre_usuario="admin_produccion",
            correo="admin.produccion@dll.test",
            password="x",
        )
        cls.operario_l1 = Usuario.objects.create_user(
            nombre_usuario="operario_prod_l1",
            correo="operario.prod.l1@dll.test",
            password="x",
            rol=RolUsuario.OPERARIO,
            local=cls.local_l1,
        )
        cls.operario_l2 = Usuario.objects.create_user(
            nombre_usuario="operario_prod_l2",
            correo="operario.prod.l2@dll.test",
            password="x",
            rol=RolUsuario.OPERARIO,
            local=cls.local_l2,
        )
        cls.vendedor_l1 = Usuario.objects.create_user(
            nombre_usuario="vendedor_prod_l1",
            correo="vendedor.prod.l1@dll.test",
            password="x",
            rol=RolUsuario.VENDEDOR,
            local=cls.local_l1,
        )
        cls.trabajador = Trabajador.objects.create(
            nombre_completo="Ana Operaria", cargo=CargoTrabajador.IMPRESOR
        )
        cls.producto = Producto.objects.create(
            codigo="PRO-CAM", nombre="Camisa sublimada"
        )
        cls.variante = VarianteProducto.objects.create(
            producto=cls.producto, sku="CAM-M"
        )
        cls.unidad = UnidadMedida.objects.create(
            codigo="und", nombre="Unidades"
        )
        cls.unidad_metro = UnidadMedida.objects.create(
            codigo="m", nombre="Metros", permite_decimales=True
        )
        cls.categoria = Categoria.objects.create(
            nombre="Materiales", tipo=TipoCategoria.MATERIAL
        )
        cls.material_continuo = Material.objects.create(
            codigo="MAT-001",
            nombre="Vinilo continuo",
            categoria=cls.categoria,
            unidad_medida=cls.unidad_metro,
            es_continuo=True,
        )
        cls.material_unitario = Material.objects.create(
            codigo="MAT-002",
            nombre="Tinta",
            categoria=cls.categoria,
            unidad_medida=cls.unidad,
            es_continuo=False,
        )
        cls.maquina_l1 = Maquina.objects.create(
            codigo="MQ-001",
            nombre="Plóter",
            local=cls.local_l1,
            tipo=TipoMaquina.IMPRESORA,
        )

    def setUp(self):
        """Inventario mutable por prueba (stock y lote continuo)."""
        self.stock_continuo_l1 = Stock.objects.create(
            local=self.local_l1,
            material=self.material_continuo,
            cantidad_disponible=Decimal("100.0000"),
        )
        self.stock_unitario_l1 = Stock.objects.create(
            local=self.local_l1,
            material=self.material_unitario,
            cantidad_disponible=Decimal("50.0000"),
        )
        self.stock_continuo_l2 = Stock.objects.create(
            local=self.local_l2,
            material=self.material_continuo,
            cantidad_disponible=Decimal("100.0000"),
        )
        self.lote_continuo = Lote.objects.create(
            material=self.material_continuo,
            local=self.local_l1,
            numero_lote="LOTE-001",
            longitud_inicial=Decimal("10.0000"),
            longitud_actual=Decimal("10.0000"),
            costo_unitario=Decimal("2.00"),
        )
        self.lote_l2 = Lote.objects.create(
            material=self.material_continuo,
            local=self.local_l2,
            numero_lote="LOTE-002",
            longitud_inicial=Decimal("10.0000"),
            longitud_actual=Decimal("10.0000"),
            costo_unitario=Decimal("2.00"),
        )

    def crear_orden(self, *, local=None, cantidad="5", usuario=None, **kwargs):
        """Crea una orden vía servicio con valores válidos por defecto."""
        return services.crear_orden(
            usuario or self.operario_l1,
            variante=self.variante,
            cantidad=Decimal(cantidad),
            local_origen=local or self.local_l1,
            **kwargs,
        )

    def crear_paso(
        self,
        orden,
        numero=1,
        *,
        local=None,
        estado=EstadoPasoProduccion.PENDIENTE,
        tipo=TipoPaso.IMPRESION,
        **kwargs,
    ):
        """Crea un paso directamente en BD para montar escenarios."""
        return PasoProduccion.objects.create(
            orden_produccion=orden,
            orden_paso=numero,
            tipo=tipo,
            local=local or self.local_l1,
            estado=estado,
            **kwargs,
        )

    def orden_manual(self, *, codigo="OP-TEST", local=None, cantidad="5"):
        """Crea una orden directa sin consumir el correlativo."""
        return OrdenProduccion.objects.create(
            codigo=codigo,
            variante=self.variante,
            cantidad=Decimal(cantidad),
            local_origen=local or self.local_l1,
        )
