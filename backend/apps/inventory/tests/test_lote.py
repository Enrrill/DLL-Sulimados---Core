"""Pruebas del ciclo de vida de lotes (RF-18..20, 22)."""

from datetime import timedelta
from decimal import Decimal
from unittest import mock

from django.core.exceptions import PermissionDenied
from django.utils import timezone
from rest_framework.test import APITestCase

from backend.apps.catalog.choices import TipoCategoria
from backend.apps.catalog.models import Categoria, Material, UnidadMedida
from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario
from backend.apps.inventory import services
from backend.apps.inventory.choices import EstadoLote, TipoMovimiento
from backend.apps.inventory.models import MovimientoStock, Stock


class BaseLoteTest(APITestCase):
    """Escenario base: 2 locales, usuarios, material continuo y contable."""

    @classmethod
    def setUpTestData(cls):
        """Locales, usuarios y catálogo compartidos e inmutables."""
        cls.local_l1 = Local.objects.create(
            codigo="L01", nombre="Local Principal"
        )
        cls.local_l2 = Local.objects.create(
            codigo="L02", nombre="Local 2"
        )
        cls.admin = Usuario.objects.create_user(
            nombre_usuario="admin_lote",
            correo="admin.lote@dll.test",
            password="x",
            rol=RolUsuario.ADMINISTRADOR,
            is_superuser=True,
        )
        cls.operario_l1 = Usuario.objects.create_user(
            nombre_usuario="operario_lote_l1",
            correo="operario.lote@dll.test",
            password="x",
            rol=RolUsuario.OPERARIO,
            local=cls.local_l1,
        )

        cls.categoria = Categoria.objects.create(
            nombre="Telas", tipo=TipoCategoria.MATERIAL
        )
        cls.unidad = UnidadMedida.objects.create(
            codigo="m", nombre="Metros"
        )
        cls.material_continuo = Material.objects.create(
            codigo="TEL-001",
            nombre="Tela Blanca",
            categoria=cls.categoria,
            unidad_medida=cls.unidad,
            es_continuo=True,
        )
        cls.material_contable = Material.objects.create(
            codigo="INS-001",
            nombre="Insomismo",
            categoria=cls.categoria,
            unidad_medida=cls.unidad,
            es_continuo=False,
        )

    def crear_lote(
        self, *, codigo="ROL-001", material=None, local=None,
        cantidad="100", fecha_vencimiento=None, usuario=None,
    ):
        """Crea un lote de prueba vía el servicio (RF-18)."""
        return services.crear_lote(
            material=material or self.material_continuo,
            local=local or self.local_l1,
            numero_lote=codigo,
            cantidad=Decimal(cantidad),
            costo_unitario=Decimal("2.50"),
            fecha_vencimiento=fecha_vencimiento,
            usuario=usuario or self.admin,
        )


class CrearLoteServiceTest(BaseLoteTest):
    """Creación de lotes con entrada trazable (RF-18)."""

    def test_crear_lote_continuo_registra_longitud(self):
        """Un material continuo registra longitud inicial y actual."""
        lote = self.crear_lote(codigo="ROL-100")
        self.assertEqual(lote.longitud_inicial, Decimal("100"))
        self.assertEqual(lote.longitud_actual, Decimal("100"))
        self.assertEqual(lote.estado, EstadoLote.DISPONIBLE)

    def test_crear_lote_contable_deja_longitud_nula(self):
        """Un lote contable deja longitud_* en NULL; su saldo vive en Stock."""
        lote = self.crear_lote(
            codigo="INS-100",
            material=self.material_contable,
            cantidad="50",
        )
        self.assertIsNone(lote.longitud_inicial)
        self.assertIsNone(lote.longitud_actual)

    def test_crear_lote_suma_al_stock(self):
        """La creación del lote suma la cantidad al stock del local."""
        self.crear_lote(codigo="ROL-200")
        stock = Stock.objects.get(
            local=self.local_l1, material=self.material_continuo
        )
        self.assertEqual(stock.cantidad_disponible, Decimal("100"))
        mov = MovimientoStock.objects.get(
            tipo=TipoMovimiento.ENTRADA, local=self.local_l1
        )
        self.assertIn("ROL-200", mov.referencia)

    def test_crear_lote_numero_duplicado(self):
        """Un número de lote repetido lanza ValueError."""
        self.crear_lote(codigo="ROL-300")
        with self.assertRaises(ValueError):
            self.crear_lote(codigo="ROL-300")

    def test_crear_lote_sin_alcance_local(self):
        """Un operario sin alcance sobre el local lanza PermissionDenied."""
        with self.assertRaises(PermissionDenied):
            self.crear_lote(
                codigo="ROL-400", local=self.local_l2,
                usuario=self.operario_l1,
            )


class ConsumoLoteServiceTest(BaseLoteTest):
    """Consumo por medición con salida de stock (RF-19)."""

    def test_consumo_continuo_descuenta_longitud(self):
        """El consumo descuenta la longitud_actual del lote continuo."""
        lote = self.crear_lote(codigo="ROL-500", cantidad="100")
        services.consumir_lote(
            lote, cantidad=Decimal("30"), usuario=self.operario_l1
        )
        lote.refresh_from_db()
        self.assertEqual(lote.longitud_actual, Decimal("70"))
        stock = Stock.objects.get(
            local=self.local_l1, material=self.material_continuo
        )
        self.assertEqual(stock.cantidad_disponible, Decimal("70"))
        mov = MovimientoStock.objects.get(
            tipo=TipoMovimiento.SALIDA, referencia__contains="ROL-500"
        )
        self.assertEqual(mov.cantidad, Decimal("30"))

    def test_consumo_contable_descuenta_stock(self):
        """El consumo contable descuento unidades del Stock (sin longitud)."""
        lote = self.crear_lote(
            codigo="INS-500", material=self.material_contable,
            cantidad="50",
        )
        services.consumir_lote(
            lote, cantidad=Decimal("20"), usuario=self.operario_l1
        )
        lote.refresh_from_db()
        self.assertIsNone(lote.longitud_actual)
        stock = Stock.objects.get(
            local=self.local_l1, material=self.material_contable
        )
        self.assertEqual(stock.cantidad_disponible, Decimal("30"))
        mov = MovimientoStock.objects.get(
            tipo=TipoMovimiento.SALIDA, referencia__contains="INS-500"
        )
        self.assertEqual(mov.cantidad, Decimal("20"))

    def test_consumo_mayor_al_saldo_continuo(self):
        """Consumir más que la longitud disponible lanza ValueError."""
        lote = self.crear_lote(codigo="ROL-600", cantidad="100")
        with self.assertRaises(ValueError):
            services.consumir_lote(
                lote, cantidad=Decimal("150"), usuario=self.operario_l1
            )
        lote.refresh_from_db()
        self.assertEqual(lote.longitud_actual, Decimal("100"))

    def test_consumo_mayor_al_stock_contable(self):
        """Consumir más que el saldo de Stock lanza ValueError."""
        lote = self.crear_lote(
            codigo="INS-600", material=self.material_contable,
            cantidad="50",
        )
        with self.assertRaises(ValueError):
            services.consumir_lote(
                lote, cantidad=Decimal("999"), usuario=self.operario_l1
            )

    def test_lote_vencido_no_consumible_y_marcado(self):
        """Un lote vencido no se consume y queda marcado descartable."""
        ayer = timezone.localdate() - timedelta(days=1)
        lote = self.crear_lote(
            codigo="ROL-700", fecha_vencimiento=ayer
        )
        with self.assertRaises(ValueError):
            services.consumir_lote(
                lote, cantidad=Decimal("10"), usuario=self.operario_l1
            )
        lote.refresh_from_db()
        self.assertEqual(lote.estado, EstadoLote.VENCIDO)


class DesperdicioYEstadosServiceTest(BaseLoteTest):
    """Desperdicio consolidado y estados híbridos (RF-20, RF-22)."""

    def test_entrada_lote_reversion_no_infla_longitud_inicial(self):
        """Revertir una salida no debe inflar la longitud inicial."""
        lote = self.crear_lote(codigo="ROL-960", cantidad="100")
        services.consumir_lote(
            lote, cantidad=Decimal("20"), usuario=self.admin
        )
        lote.refresh_from_db()
        services.entrada_lote(
            lote,
            cantidad=Decimal("20"),
            origen="TRANSFERENCIA",
            afectar_longitud_inicial=False,
            usuario=self.admin,
        )
        lote.refresh_from_db()
        self.assertEqual(lote.longitud_inicial, Decimal("100"))
        self.assertEqual(lote.longitud_actual, Decimal("100"))

    def test_desperdicio_descuenta_stock_continuo(self):
        """El desperdicio continuo descuenta todo el saldo remanente."""
        lote = self.crear_lote(codigo="ROL-910", cantidad="100")
        services.marcar_desperdicio(
            lote, motivo="sobrante bajo el mínimo", usuario=self.admin
        )
        lote.refresh_from_db()
        self.assertEqual(lote.longitud_actual, Decimal("0"))
        stock = Stock.objects.get(
            local=self.local_l1, material=self.material_continuo
        )
        self.assertEqual(stock.cantidad_disponible, Decimal("0"))
        mov = MovimientoStock.objects.get(
            tipo=TipoMovimiento.SALIDA,
            referencia__startswith="DESPERDICIO",
        )
        self.assertEqual(mov.cantidad, Decimal("100"))
        self.assertEqual(mov.material, self.material_continuo)

    def test_desperdicio_contable_requiere_cantidad(self):
        """Un material no continuo exige la cantidad a descartar."""
        lote = self.crear_lote(
            codigo="INS-910",
            material=self.material_contable,
            cantidad="50",
        )
        with self.assertRaises(ValueError):
            services.marcar_desperdicio(
                lote, motivo="dañado", usuario=self.admin
            )
        lote.refresh_from_db()
        self.assertEqual(lote.estado, EstadoLote.DISPONIBLE)

        services.marcar_desperdicio(
            lote,
            motivo="dañado",
            cantidad=Decimal("10"),
            usuario=self.admin,
        )
        lote.refresh_from_db()
        self.assertEqual(lote.estado, EstadoLote.DESPERDICIO)
        stock = Stock.objects.get(
            local=self.local_l1, material=self.material_contable
        )
        self.assertEqual(stock.cantidad_disponible, Decimal("40"))

    def test_desperdicio_conserva_estado_y_motivo(self):
        """Marcar desperdicio consolida el estado y registra el motivo."""
        lote = self.crear_lote(codigo="ROL-800", cantidad="100")
        services.marcar_desperdicio(
            lote, motivo="sobrante 2m bajo el mínimo", usuario=self.admin
        )
        lote.refresh_from_db()
        self.assertEqual(lote.estado, EstadoLote.DESPERDICIO)
        self.assertEqual(
            lote.motivo_desperdicio, "sobrante 2m bajo el mínimo"
        )

    def test_desperdicio_sin_motivo(self):
        """Un motivo vacío lanza ValueError."""
        lote = self.crear_lote(codigo="ROL-801")
        with self.assertRaises(ValueError):
            services.marcar_desperdicio(
                lote, motivo="   ", usuario=self.admin
            )

    def test_desperdicio_no_consumible(self):
        """Un lote en desperdicio no admite consumo."""
        lote = self.crear_lote(codigo="ROL-802")
        services.marcar_desperdicio(
            lote, motivo="mancha irreversible", usuario=self.admin
        )
        with self.assertRaises(ValueError):
            services.consumir_lote(
                lote, cantidad=Decimal("1"), usuario=self.admin
            )

    def test_cambiar_estado_lote(self):
        """El estado híbrido cambia a los valores admitidos (RF-22)."""
        lote = self.crear_lote(codigo="ROL-900")
        services.cambiar_estado_lote(
            lote, estado=EstadoLote.CONSIGNADO, usuario=self.admin
        )
        lote.refresh_from_db()
        self.assertEqual(lote.estado, EstadoLote.CONSIGNADO)

    def test_cambiar_estado_invalido_o_desperdicio(self):
        """Rechaza estados no admitidos y el desperdicio directo."""
        lote = self.crear_lote(codigo="ROL-901")
        with self.assertRaises(ValueError):
            services.cambiar_estado_lote(
                lote, estado="INVENTADO", usuario=self.admin
            )
        with self.assertRaises(ValueError):
            services.cambiar_estado_lote(
                lote, estado=EstadoLote.DESPERDICIO, usuario=self.admin
            )

    def test_desperdicio_es_irreversible(self):
        """Un lote consolidado en desperdicio no vuelve a DISPONIBLE."""
        lote = self.crear_lote(codigo="ROL-902")
        services.marcar_desperdicio(
            lote, motivo="fin de rollo", usuario=self.admin
        )
        with self.assertRaises(ValueError):
            services.cambiar_estado_lote(
                lote, estado=EstadoLote.DISPONIBLE, usuario=self.admin
            )


class ValorizacionGanchoTest(BaseLoteTest):
    """Gancho RF-23 hacia valorización (Pablo, Hito 2)."""

    @mock.patch("backend.apps.inventory.services.actualizar_costo_promedio")
    def test_entrada_alimenta_valorizacion(self, mock_costo):
        """La creación y la entrada invocan el gancho de valorización."""
        lote = self.crear_lote(codigo="ROL-950", cantidad="100")
        mock_costo.assert_called_once()
        kwargs = mock_costo.call_args.kwargs
        self.assertEqual(kwargs["material"], self.material_continuo)
        self.assertEqual(kwargs["local"], self.local_l1)
        self.assertEqual(kwargs["cantidad_entrante"], Decimal("100"))
        self.assertEqual(kwargs["costo_unitario"], Decimal("2.50"))

        services.entrada_lote(
            lote, cantidad=Decimal("10"), origen="COMPRA",
            usuario=self.admin,
        )
        self.assertEqual(mock_costo.call_count, 2)


class ListarLotesServiceTest(BaseLoteTest):
    """Listado con alcance multi-local y filtros (RF-16, RF-18)."""

    def setUp(self):
        super().setUp()
        self.lote_l1 = self.crear_lote(codigo="ROL-970")
        self.lote_l2 = self.crear_lote(
            codigo="ROL-971", local=self.local_l2
        )
        self.lote_vencido = self.crear_lote(
            codigo="ROL-972",
            fecha_vencimiento=timezone.localdate() - timedelta(days=1),
        )

    def test_scope_por_local(self):
        """El operario de L01 solo ve los lotes de su local."""
        lotes = services.listar_lotes(self.operario_l1)
        self.assertTrue(
            all(item.local == self.local_l1 for item in lotes)
        )
        self.assertNotIn(self.lote_l2, lotes)

    def test_local_ajeno_denegado(self):
        """Consultar el lote de otro local lanza PermissionDenied."""
        with self.assertRaises(PermissionDenied):
            services.listar_lotes(self.operario_l1, local=self.local_l2)

    def test_filtro_por_estado(self):
        """El filtro estado devuelve solo ese estado."""
        services.cambiar_estado_lote(
            self.lote_l1, estado=EstadoLote.RESERVADO,
            usuario=self.admin,
        )
        lotes = services.listar_lotes(
            self.admin, estado=EstadoLote.RESERVADO
        )
        self.assertEqual(list(lotes), [self.lote_l1])

    def test_filtro_estado_invalido(self):
        """Un estado no admitido lanza ValueError."""
        with self.assertRaises(ValueError):
            services.listar_lotes(self.admin, estado="OTRO")

    def test_filtro_vencimiento(self):
        """El filtro vencido devuelve solo lotes con fecha pasada."""
        lotes = services.listar_lotes(self.admin, vencimiento="vencido")
        self.assertEqual(list(lotes), [self.lote_vencido])

    def test_listar_lotes_ignora_inactivos(self):
        """El borrado lógico excluye el lote del listado."""
        self.lote_l1.activo = False
        self.lote_l1.save(update_fields=["activo", "actualizado_en"])
        lotes = services.listar_lotes(self.admin)
        self.assertNotIn(self.lote_l1, lotes)
