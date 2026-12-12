"""Pruebas de consumo de materiales y desperdicio (RF-32, RF-34)."""

from decimal import Decimal

from django.test import TestCase, override_settings
from django.urls import include, path
from django.utils import timezone
from rest_framework.routers import DefaultRouter
from rest_framework.test import APITestCase

from backend.apps.production import services
from backend.apps.production.choices import (
    EstadoOrdenProduccion,
    EstadoPasoProduccion,
    TipoConsumo,
)
from backend.apps.production.models import OrdenProduccion
from backend.apps.production.tests.fixtures import ProduccionFixturesMixin
from backend.apps.production.views_consumo import ConsumoMaterialViewSet

router = DefaultRouter()
router.register(r"consumos", ConsumoMaterialViewSet, basename="test-consumo")

urlpatterns = [
    path("api/v1/production/", include(router.urls)),
]


class ConsumoFixturesMixin(ProduccionFixturesMixin):
    """Agrega una orden con un paso en proceso en L01."""

    def setUp(self):
        """Prepara la orden y el paso que reciben consumos."""
        super().setUp()
        self.orden = self.orden_manual()
        self.paso = self.crear_paso(
            self.orden,
            1,
            local=self.local_l1,
            estado=EstadoPasoProduccion.EN_PROCESO,
        )


class RegistrarConsumoTest(ConsumoFixturesMixin, TestCase):
    """Descuento de lote/stock y validaciones de desperdicio."""

    def test_consumo_lote_continuo(self):
        """Descuenta longitud del lote, stock y registra el movimiento."""
        consumo = services.registrar_consumo(
            self.paso,
            cantidad_consumida=Decimal("3"),
            unidad_medida=self.unidad_metro,
            lote=self.lote_continuo,
            usuario=self.operario_l1,
        )

        self.lote_continuo.refresh_from_db()
        self.stock_continuo_l1.refresh_from_db()
        self.assertEqual(self.lote_continuo.longitud_actual, Decimal("7.0000"))
        self.assertEqual(
            self.stock_continuo_l1.cantidad_disponible, Decimal("97.0000")
        )
        self.assertEqual(consumo.lote, self.lote_continuo)
        self.assertIsNone(consumo.stock_id)
        self.assertIsNotNone(consumo.movimiento_stock_id)

    def test_consumo_stock(self):
        """Descuenta el saldo del stock sin tocar lotes."""
        consumo = services.registrar_consumo(
            self.paso,
            cantidad_consumida=Decimal("2"),
            unidad_medida=self.unidad,
            stock=self.stock_unitario_l1,
            usuario=self.operario_l1,
        )

        self.stock_unitario_l1.refresh_from_db()
        self.assertEqual(
            self.stock_unitario_l1.cantidad_disponible, Decimal("48.0000")
        )
        self.assertIsNone(consumo.lote_id)
        self.assertEqual(consumo.stock, self.stock_unitario_l1)
        self.assertIsNotNone(consumo.movimiento_stock_id)

    def test_desperdicio_exige_motivo(self):
        """``DESPERDICIO`` sin motivo no se registra."""
        with self.assertRaises(ValueError):
            services.registrar_consumo(
                self.paso,
                cantidad_consumida=Decimal("1"),
                unidad_medida=self.unidad_metro,
                lote=self.lote_continuo,
                tipo=TipoConsumo.DESPERDICIO,
                usuario=self.operario_l1,
            )

    def test_desperdicio_con_motivo(self):
        """``DESPERDICIO`` con motivo normaliza el texto."""
        consumo = services.registrar_consumo(
            self.paso,
            cantidad_consumida=Decimal("1"),
            unidad_medida=self.unidad_metro,
            lote=self.lote_continuo,
            tipo=TipoConsumo.DESPERDICIO,
            motivo_desperdicio="  mancha ",
            usuario=self.operario_l1,
        )

        self.assertEqual(consumo.tipo, TipoConsumo.DESPERDICIO)
        self.assertEqual(consumo.motivo_desperdicio, "mancha")

    def test_xor_lote_stock(self):
        """Exige exactamente uno de lote o stock."""
        with self.assertRaises(ValueError):
            services.registrar_consumo(
                self.paso,
                cantidad_consumida=Decimal("1"),
                unidad_medida=self.unidad_metro,
                lote=self.lote_continuo,
                stock=self.stock_continuo_l1,
                usuario=self.operario_l1,
            )
        with self.assertRaises(ValueError):
            services.registrar_consumo(
                self.paso,
                cantidad_consumida=Decimal("1"),
                unidad_medida=self.unidad_metro,
                usuario=self.operario_l1,
            )

    def test_lote_de_otro_local(self):
        """El lote debe pertenecer al local del paso y no se descuenta."""
        with self.assertRaises(ValueError):
            services.registrar_consumo(
                self.paso,
                cantidad_consumida=Decimal("1"),
                unidad_medida=self.unidad_metro,
                lote=self.lote_l2,
                usuario=self.admin,
            )

        self.lote_l2.refresh_from_db()
        self.assertEqual(self.lote_l2.longitud_actual, Decimal("10.0000"))

    def test_unidad_no_coincide(self):
        """La unidad indicada debe ser la del material."""
        with self.assertRaises(ValueError):
            services.registrar_consumo(
                self.paso,
                cantidad_consumida=Decimal("1"),
                unidad_medida=self.unidad,
                lote=self.lote_continuo,
                usuario=self.operario_l1,
            )

    def test_solo_pasos_en_proceso(self):
        """Un paso PENDIENTE no admite consumos."""
        pendiente = self.crear_paso(self.orden, 2, local=self.local_l1)

        with self.assertRaises(ValueError):
            services.registrar_consumo(
                pendiente,
                cantidad_consumida=Decimal("1"),
                unidad_medida=self.unidad_metro,
                lote=self.lote_continuo,
                usuario=self.operario_l1,
            )

    def test_orden_terminada_no_consume(self):
        """Una orden terminada bloquea consumos aunque el paso siga activo."""
        OrdenProduccion.objects.filter(pk=self.orden.pk).update(
            estado=EstadoOrdenProduccion.TERMINADA,
            costo_total=0,
            fecha_cierre=timezone.now(),
        )

        with self.assertRaises(ValueError):
            services.registrar_consumo(
                self.paso,
                cantidad_consumida=Decimal("1"),
                unidad_medida=self.unidad_metro,
                lote=self.lote_continuo,
                usuario=self.admin,
            )

    def test_cantidad_invalida(self):
        """Rechaza cantidades no positivas y no numéricas."""
        for cantidad in ("0", "-1", "abc"):
            with self.assertRaises(ValueError):
                services.registrar_consumo(
                    self.paso,
                    cantidad_consumida=cantidad,
                    unidad_medida=self.unidad_metro,
                    lote=self.lote_continuo,
                    usuario=self.operario_l1,
                )


class ListarConsumosTest(ConsumoFixturesMixin, TestCase):
    """Alcance multi-local y filtros de ``listar_consumos``."""

    def test_alcance_y_filtros(self):
        """Cada operario ve los consumos de su local."""
        consumo_l1 = services.registrar_consumo(
            self.paso,
            cantidad_consumida=Decimal("1"),
            unidad_medida=self.unidad_metro,
            lote=self.lote_continuo,
            usuario=self.operario_l1,
        )
        orden_l2 = self.orden_manual(codigo="OP-L2", local=self.local_l2)
        paso_l2 = self.crear_paso(
            orden_l2,
            1,
            local=self.local_l2,
            estado=EstadoPasoProduccion.EN_PROCESO,
        )
        services.registrar_consumo(
            paso_l2,
            cantidad_consumida=Decimal("2"),
            unidad_medida=self.unidad_metro,
            lote=self.lote_l2,
            tipo=TipoConsumo.DESPERDICIO,
            motivo_desperdicio="mancha",
            usuario=self.operario_l2,
        )

        self.assertEqual(services.listar_consumos(self.operario_l1).count(), 1)
        self.assertEqual(services.listar_consumos(self.operario_l2).count(), 1)
        self.assertEqual(services.listar_consumos(self.admin).count(), 2)
        self.assertEqual(
            services.listar_consumos(self.admin, paso=consumo_l1.paso_id).count(),
            1,
        )
        self.assertEqual(
            services.listar_consumos(
                self.admin, tipo=TipoConsumo.DESPERDICIO
            ).count(),
            1,
        )
        with self.assertRaises(ValueError):
            services.listar_consumos(self.admin, tipo="RARO")
        with self.assertRaises(ValueError):
            services.listar_consumos(self.admin, paso="abc")


@override_settings(ROOT_URLCONF=__name__)
class ConsumoAPITest(ConsumoFixturesMixin, APITestCase):
    """Endpoints ``/api/v1/production/consumos/``."""

    url = "/api/v1/production/consumos/"

    def setUp(self):
        """Autentica al operario de L01."""
        super().setUp()
        self.client.force_authenticate(self.operario_l1)

    def datos(self, **overrides):
        """Cuerpo válido para registrar un consumo de lote."""
        datos = {
            "paso": self.paso.pk,
            "cantidad_consumida": "2",
            "unidad_medida": self.unidad_metro.pk,
            "lote": self.lote_continuo.pk,
        }
        datos.update(overrides)
        return datos

    def test_registrar_listar_y_consultar(self):
        """Registra un consumo, lo lista y ve su detalle."""
        creada = self.client.post(self.url, self.datos())
        listado = self.client.get(
            f"{self.url}?orden_produccion={self.orden.pk}"
        )
        detalle = self.client.get(f"{self.url}{creada.data['id']}/")

        self.assertEqual(creada.status_code, 201)
        self.assertIsNotNone(creada.data["movimiento_stock_id"])
        self.assertEqual(listado.data["count"], 1)
        self.assertEqual(detalle.status_code, 200)

    def test_consumo_stock_por_api(self):
        """Registra un consumo sobre stock."""
        datos = self.datos(
            stock=self.stock_unitario_l1.pk,
            unidad_medida=self.unidad.pk,
        )
        datos.pop("lote")

        respuesta = self.client.post(self.url, datos)

        self.assertEqual(respuesta.status_code, 201)
        self.assertIsNone(respuesta.data["lote"])

    def test_desperdicio_por_api(self):
        """Sin motivo responde 400; con motivo responde 201."""
        sin_motivo = self.client.post(
            self.url,
            self.datos(tipo=TipoConsumo.DESPERDICIO),
        )
        con_motivo = self.client.post(
            self.url,
            self.datos(
                tipo=TipoConsumo.DESPERDICIO,
                motivo_desperdicio="mancha",
            ),
        )

        self.assertEqual(sin_motivo.status_code, 400)
        self.assertEqual(con_motivo.status_code, 201)

    def test_xor_y_local_ajeno_por_api(self):
        """Lote+stock y lote de otro local responden 400."""
        ambos = self.client.post(
            self.url, self.datos(stock=self.stock_continuo_l1.pk)
        )
        ajeno = self.client.post(
            self.url, self.datos(lote=self.lote_l2.pk)
        )

        self.assertEqual(ambos.status_code, 400)
        self.assertEqual(ajeno.status_code, 400)

    def test_paso_no_en_proceso_por_api(self):
        """Un paso PENDIENTE responde 400."""
        pendiente = self.crear_paso(self.orden, 2, local=self.local_l1)

        respuesta = self.client.post(
            self.url, self.datos(paso=pendiente.pk)
        )

        self.assertEqual(respuesta.status_code, 400)

    def test_vendedor_solo_consulta(self):
        """El vendedor lista consumos pero no los registra."""
        self.client.force_authenticate(self.vendedor_l1)

        self.assertEqual(self.client.get(self.url).status_code, 200)
        self.assertEqual(self.client.post(self.url, self.datos()).status_code, 403)

    def test_consumo_no_se_edita_ni_borra(self):
        """PATCH y DELETE no existen para el historial de consumos."""
        consumo = services.registrar_consumo(
            self.paso,
            cantidad_consumida=Decimal("1"),
            unidad_medida=self.unidad_metro,
            lote=self.lote_continuo,
            usuario=self.operario_l1,
        )
        detalle = f"{self.url}{consumo.pk}/"

        self.assertEqual(self.client.patch(detalle, {"tipo": "USO"}).status_code, 405)
        self.assertEqual(self.client.delete(detalle).status_code, 405)
