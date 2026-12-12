"""Pruebas de órdenes de producción y cierre con costeo (RF-30, RF-35)."""

from decimal import Decimal

from django.core.exceptions import PermissionDenied
from django.test import TestCase, override_settings
from django.urls import include, path
from django.utils import timezone
from rest_framework.routers import DefaultRouter
from rest_framework.test import APITestCase

from backend.apps.core.models import TasaCambio
from backend.apps.inventory.models import Stock
from backend.apps.production import services
from backend.apps.production.choices import (
    EstadoOrdenProduccion,
    EstadoPasoProduccion,
    Moneda,
    TipoPaso,
)
from backend.apps.production.models import OrdenProduccion
from backend.apps.production.tests.fixtures import ProduccionFixturesMixin
from backend.apps.production.views_orden import OrdenProduccionViewSet
from backend.apps.sales.choices import EstadoPedido
from backend.apps.sales.models import Cliente, PedidoVenta

router = DefaultRouter()
router.register(r"ordenes", OrdenProduccionViewSet, basename="test-orden")

urlpatterns = [
    path("api/v1/production/", include(router.urls)),
]


class OrdenFixturesMixin(ProduccionFixturesMixin):
    """Agrega un cliente para montar pedidos de venta."""

    def crear_pedido(self, *, estado=EstadoPedido.CONFIRMADO):
        """Crea un pedido mínimo en el estado solicitado."""
        cliente = Cliente.objects.create(nombre="Cliente de prueba")
        return PedidoVenta.objects.create(
            codigo="PRE-TEST-000001",
            cliente=cliente,
            local=self.local_l1,
            estado=estado,
            moneda=Moneda.USD,
            total=Decimal("0"),
        )


class CrearOrdenTest(OrdenFixturesMixin, TestCase):
    """Creación directa, desde pedido y con ruta inicial."""

    def test_crear_orden_directa(self):
        """Genera código con el local y deja la orden en CREADA."""
        orden = self.crear_orden()

        self.assertEqual(orden.estado, EstadoOrdenProduccion.CREADA)
        self.assertTrue(orden.codigo.startswith("L01-ORD-"))
        self.assertEqual(orden.cantidad, Decimal("5.0000"))

    def test_codigo_unico_entre_locales(self):
        """El correlativo compartido no colisiona entre L01 y L02."""
        orden_l1 = self.crear_orden(usuario=self.operario_l1)
        orden_l2 = self.crear_orden(
            usuario=self.operario_l2, local=self.local_l2
        )

        self.assertNotEqual(orden_l1.codigo, orden_l2.codigo)
        self.assertTrue(orden_l1.codigo.startswith("L01-ORD-"))
        self.assertTrue(orden_l2.codigo.startswith("L02-ORD-"))

    def test_crear_orden_con_pedido_confirmado(self):
        """Un pedido CONFIRMADO pasa a EN_PRODUCCION y queda vinculado."""
        pedido = self.crear_pedido()

        orden = self.crear_orden(pedido_venta_id=pedido.pk)

        pedido.refresh_from_db()
        self.assertEqual(pedido.estado, EstadoPedido.EN_PRODUCCION)
        self.assertEqual(orden.pedido_venta_id, pedido.pk)

    def test_crear_orden_con_pedido_ya_en_produccion(self):
        """Un pedido EN_PRODUCCION se acepta sin repetir la transición."""
        pedido = self.crear_pedido(estado=EstadoPedido.EN_PRODUCCION)

        orden = self.crear_orden(pedido_venta_id=pedido.pk)

        pedido.refresh_from_db()
        self.assertEqual(pedido.estado, EstadoPedido.EN_PRODUCCION)
        self.assertEqual(orden.pedido_venta_id, pedido.pk)

    def test_crear_orden_con_pedido_no_apto(self):
        """Un pedido COTIZADO no puede producir."""
        pedido = self.crear_pedido(estado=EstadoPedido.COTIZADO)

        with self.assertRaises(ValueError):
            self.crear_orden(pedido_venta_id=pedido.pk)

    def test_crear_orden_con_ruta_inicial(self):
        """Crea los pasos anidados en la misma transacción."""
        orden = self.crear_orden(
            usuario=self.admin,
            pasos=[
                {"orden_paso": 1, "tipo": TipoPaso.IMPRESION, "local": self.local_l1},
                {"orden_paso": 2, "tipo": TipoPaso.CONFECCION, "local": self.local_l2},
            ],
        )

        self.assertEqual(orden.pasos.count(), 2)
        self.assertEqual(
            list(orden.pasos.values_list("local__codigo", flat=True)),
            ["L01", "L02"],
        )

    def test_crear_orden_datos_invalidos(self):
        """Rechaza cantidad no positiva y variante ausente."""
        with self.assertRaises(ValueError):
            self.crear_orden(cantidad="0")
        with self.assertRaises(ValueError):
            services.crear_orden(
                self.operario_l1,
                variante=None,
                cantidad=Decimal("1"),
                local_origen=self.local_l1,
            )

    def test_crear_orden_local_ajeno_deniega(self):
        """Un operario de L01 no crea órdenes en L02."""
        with self.assertRaises(PermissionDenied):
            self.crear_orden(local=self.local_l2, usuario=self.operario_l1)


class CicloOrdenTest(OrdenFixturesMixin, TestCase):
    """Transiciones de estado, anulación y cierre con costeo."""

    def test_iniciar_orden(self):
        """CREADA -> EN_PRODUCCION y no admite repetir."""
        orden = self.crear_orden()

        orden = services.iniciar_orden(orden, usuario=self.operario_l1)

        self.assertEqual(orden.estado, EstadoOrdenProduccion.EN_PRODUCCION)
        with self.assertRaises(ValueError):
            services.iniciar_orden(orden, usuario=self.operario_l1)

    def test_anular_orden(self):
        """Anula una orden abierta y rechaza repetir."""
        orden = self.crear_orden()

        orden = services.anular_orden(orden, motivo="  duplicada ", usuario=self.admin)

        self.assertEqual(orden.estado, EstadoOrdenProduccion.ANULADA)
        with self.assertRaises(ValueError):
            services.anular_orden(orden, usuario=self.admin)

    def test_anular_orden_terminada_falla(self):
        """Una orden TERMINADA no se anula."""
        orden = self.crear_orden()
        OrdenProduccion.objects.filter(pk=orden.pk).update(
            estado=EstadoOrdenProduccion.TERMINADA,
            costo_total=Decimal("0"),
            fecha_cierre=timezone.now(),
        )
        orden.refresh_from_db()

        with self.assertRaises(ValueError):
            services.anular_orden(orden, usuario=self.admin)

    def _orden_con_dos_pasos(self):
        """Orden con pasos en L01 y L02 listos para operar."""
        orden = self.crear_orden()
        paso_l1 = self.crear_paso(
            orden,
            1,
            local=self.local_l1,
            estado=EstadoPasoProduccion.EN_PROCESO,
        )
        paso_l2 = self.crear_paso(orden, 2, local=self.local_l2)
        return orden, paso_l1, paso_l2

    def test_cerrar_orden_costea_ingresa_stock_y_notifica_pedido(self):
        """Costea materiales y horas, ingresa producto y marca pedido LISTO."""
        pedido = self.crear_pedido(estado=EstadoPedido.EN_PRODUCCION)
        orden = self.crear_orden(pedido_venta_id=pedido.pk)
        paso_l1 = self.crear_paso(
            orden,
            1,
            local=self.local_l1,
            estado=EstadoPasoProduccion.EN_PROCESO,
        )
        paso_l2 = self.crear_paso(orden, 2, local=self.local_l2)

        services.registrar_operacion(
            paso_l1,
            maquina=self.maquina_l1,
            operador_trabajador=self.trabajador,
            duracion_minutos=Decimal("60"),
            usuario=self.operario_l1,
        )
        services.registrar_consumo(
            paso_l1,
            cantidad_consumida=Decimal("3"),
            unidad_medida=self.unidad_metro,
            lote=self.lote_continuo,
            usuario=self.operario_l1,
        )
        services.terminar_paso(paso_l1, usuario=self.operario_l1)
        services.iniciar_paso(paso_l2, usuario=self.operario_l2)
        services.terminar_paso(paso_l2, usuario=self.operario_l2)

        orden = services.cerrar_orden(
            orden,
            usuario=self.admin,
            moneda=Moneda.USD,
            tarifa_hora=Decimal("10"),
        )

        self.assertEqual(orden.estado, EstadoOrdenProduccion.TERMINADA)
        self.assertEqual(orden.costo_materiales, Decimal("6.00"))
        self.assertEqual(orden.costo_horas, Decimal("10.00"))
        self.assertEqual(orden.costo_total, Decimal("16.00"))
        self.assertIsNotNone(orden.fecha_cierre)
        self.assertTrue(
            Stock.objects.filter(
                local=self.local_l2,
                variante=self.variante,
                cantidad_disponible=Decimal("5.0000"),
            ).exists()
        )
        pedido.refresh_from_db()
        self.assertEqual(pedido.estado, EstadoPedido.LISTO)
        self.lote_continuo.refresh_from_db()
        self.assertEqual(self.lote_continuo.longitud_actual, Decimal("7.0000"))

    def test_cerrar_orden_convierte_costos_a_ves(self):
        """Convierte el costo del lote USD a VES con la tasa vigente."""
        TasaCambio.objects.create(dolares_a_bs=Decimal("40.00"))
        orden = self.crear_orden()
        paso = self.crear_paso(
            orden,
            1,
            local=self.local_l1,
            estado=EstadoPasoProduccion.EN_PROCESO,
        )
        services.registrar_consumo(
            paso,
            cantidad_consumida=Decimal("3"),
            unidad_medida=self.unidad_metro,
            lote=self.lote_continuo,
            usuario=self.operario_l1,
        )
        paso.estado = EstadoPasoProduccion.TERMINADO
        paso.terminado_en = timezone.now()
        paso.save(update_fields=["estado", "terminado_en"])

        orden = services.cerrar_orden(
            orden, usuario=self.admin, moneda=Moneda.VES
        )

        self.assertEqual(orden.moneda, Moneda.VES)
        self.assertEqual(orden.costo_materiales, Decimal("240.00"))
        self.assertEqual(orden.costo_total, Decimal("240.00"))

    def test_cerrar_orden_con_pasos_pendientes_falla(self):
        """Exige que todos los pasos activos estén TERMINADO."""
        orden, _, _ = self._orden_con_dos_pasos()
        services.terminar_paso(
            orden.pasos.get(orden_paso=1),
            usuario=self.operario_l1,
        )

        with self.assertRaises(ValueError):
            services.cerrar_orden(orden, usuario=self.admin)

    def test_cerrar_orden_sin_pasos_falla(self):
        """Una orden sin ruta no se puede cerrar."""
        orden = self.crear_orden()

        with self.assertRaises(ValueError):
            services.cerrar_orden(orden, usuario=self.admin)

    def test_cerrar_orden_ajena_deniega(self):
        """Un operario de L02 no cierra una orden que solo toca L01."""
        orden = self.crear_orden()
        self.crear_paso(
            orden,
            1,
            local=self.local_l1,
            estado=EstadoPasoProduccion.TERMINADO,
            terminado_en=timezone.now(),
        )

        with self.assertRaises(PermissionDenied):
            services.cerrar_orden(orden, usuario=self.operario_l2)


class ListarOrdenesTest(OrdenFixturesMixin, TestCase):
    """Alcance multi-local y filtros de ``listar_ordenes``."""

    def setUp(self):
        """Crea órdenes en L01, L02 y una ruta que cruza ambos locales."""
        super().setUp()
        self.orden_l1 = self.crear_orden(usuario=self.admin)
        self.orden_l2 = self.crear_orden(
            usuario=self.admin, local=self.local_l2
        )
        self.orden_mixta = self.crear_orden(
            usuario=self.admin,
            pasos=[
                {"orden_paso": 1, "tipo": TipoPaso.IMPRESION, "local": self.local_l2}
            ],
        )

    def test_alcance_por_origen_o_paso(self):
        """Cada operario ve las órdenes de su local y las rutas que lo tocan."""
        self.assertEqual(services.listar_ordenes(self.operario_l1).count(), 2)
        self.assertEqual(services.listar_ordenes(self.operario_l2).count(), 2)
        self.assertEqual(services.listar_ordenes(self.admin).count(), 3)

    def test_filtro_por_local_ajeno_deniega(self):
        """Filtrar por un local no operable lanza PermissionDenied."""
        with self.assertRaises(PermissionDenied):
            services.listar_ordenes(self.operario_l1, local=self.local_l2)

    def test_filtros_y_busqueda(self):
        """Filtra por estado, pedido y texto."""
        por_estado = services.listar_ordenes(
            self.admin, estado=EstadoOrdenProduccion.CREADA
        )
        por_busqueda = services.listar_ordenes(self.admin, search="camisa")

        self.assertEqual(por_estado.count(), 3)
        self.assertEqual(por_busqueda.count(), 3)
        with self.assertRaises(ValueError):
            services.listar_ordenes(self.admin, estado="RARA")

    def test_obtener_orden_valida_alcance(self):
        """Un operario de L02 ve la orden mixta por su paso en L02."""
        self.assertEqual(
            services.obtener_orden(self.operario_l2, self.orden_mixta.pk).pk,
            self.orden_mixta.pk,
        )


@override_settings(ROOT_URLCONF=__name__)
class OrdenAPITest(OrdenFixturesMixin, APITestCase):
    """Endpoints ``/api/v1/production/ordenes/``."""

    url = "/api/v1/production/ordenes/"

    def datos(self, **overrides):
        """Cuerpo válido para crear una orden."""
        datos = {
            "variante": self.variante.pk,
            "cantidad": "5",
            "local_origen": self.local_l1.pk,
        }
        datos.update(overrides)
        return datos

    def test_crear_listar_y_transicionar(self):
        """Crea, lista, actualiza, inicia y anula una orden."""
        self.client.force_authenticate(self.operario_l1)

        creada = self.client.post(self.url, self.datos())
        orden_id = creada.data["id"]
        listado = self.client.get(self.url)
        detalle = self.client.get(f"{self.url}{orden_id}/")
        actualizada = self.client.patch(
            f"{self.url}{orden_id}/", {"fecha_limite": "2026-12-31"}
        )
        iniciada = self.client.post(f"{self.url}{orden_id}/iniciar/")
        self.client.force_authenticate(self.admin)
        anulada = self.client.post(
            f"{self.url}{orden_id}/anular/", {"motivo": "duplicada"}
        )

        self.assertEqual(creada.status_code, 201)
        self.assertTrue(creada.data["codigo"].startswith("L01-ORD-"))
        self.assertEqual(listado.data["count"], 1)
        self.assertEqual(detalle.status_code, 200)
        self.assertEqual(actualizada.data["fecha_limite"], "2026-12-31")
        self.assertEqual(iniciada.data["estado"], EstadoOrdenProduccion.EN_PRODUCCION)
        self.assertEqual(anulada.data["estado"], EstadoOrdenProduccion.ANULADA)

    def test_cerrar_orden_por_api(self):
        """Cierra una orden con pasos terminados e ingresa stock."""
        orden = self.orden_manual(codigo="OP-API-1")
        self.crear_paso(
            orden,
            1,
            local=self.local_l1,
            estado=EstadoPasoProduccion.TERMINADO,
            terminado_en=timezone.now(),
        )
        self.client.force_authenticate(self.admin)

        respuesta = self.client.post(
            f"{self.url}{orden.pk}/cerrar/", {"moneda": Moneda.USD}
        )

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data["estado"], EstadoOrdenProduccion.TERMINADA)
        self.assertTrue(
            Stock.objects.filter(
                local=self.local_l1,
                variante=self.variante,
                cantidad_disponible=Decimal("5.0000"),
            ).exists()
        )

    def test_cerrar_invalido_por_api(self):
        """Cerrar una orden sin pasos responde 400."""
        orden = self.orden_manual(codigo="OP-API-2")
        self.client.force_authenticate(self.admin)

        respuesta = self.client.post(f"{self.url}{orden.pk}/cerrar/", {})

        self.assertEqual(respuesta.status_code, 400)

    def test_vendedor_solo_consulta(self):
        """El vendedor lista pero no crea órdenes."""
        self.client.force_authenticate(self.vendedor_l1)

        self.assertEqual(self.client.get(self.url).status_code, 200)
        self.assertEqual(self.client.post(self.url, self.datos()).status_code, 403)

    def test_orden_no_se_borra_ni_reemplaza(self):
        """PUT y DELETE no están permitidos."""
        orden = self.orden_manual(codigo="OP-API-3")
        self.client.force_authenticate(self.admin)
        detalle = f"{self.url}{orden.pk}/"

        self.assertEqual(self.client.put(detalle, self.datos()).status_code, 405)
        self.assertEqual(self.client.delete(detalle).status_code, 405)
