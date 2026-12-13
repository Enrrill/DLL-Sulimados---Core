"""Pruebas de cobros multi-moneda y saldo de pedidos (RF-42).

Reutiliza los escenarios de ``PedidoFixturesMixin`` (locales, usuarios,
catálogo y helper de pedidos) para no duplicar fixtures.
"""

from decimal import Decimal

from django.core.exceptions import PermissionDenied
from django.test import TestCase, override_settings
from django.urls import include, path
from django.utils import timezone
from rest_framework import status
from rest_framework.routers import DefaultRouter
from rest_framework.test import APIClient, APITestCase

from backend.apps.core.models import TasaCambio
from backend.apps.sales import services
from backend.apps.sales.choices import EstadoPedido, MetodoCobro, Moneda
from backend.apps.sales.models import Cobro, PedidoVenta
from backend.apps.sales.tests.test_pedido import PedidoFixturesMixin
from backend.apps.sales.views_cobro import CobroViewSet

# Router propio para las pruebas de API: ``sales/urls.py`` (Hito 2) todavía
# no registra los viewsets de cobros, igual que hace ``test_pedido.py``.
router = DefaultRouter()
router.register(r"cobros", CobroViewSet, basename="test-cobro")
urlpatterns = [
    path("api/v1/sales/", include(router.urls)),
]


def _tasa(dolares_a_bs=Decimal("40.0000")):
    """Registra una tasa de cambio vigente para hoy."""
    return TasaCambio.objects.create(
        fecha_vigencia=timezone.localdate(),
        dolares_a_bs=dolares_a_bs,
    )


class SaldoPedidoTest(PedidoFixturesMixin, TestCase):
    """Cálculo de ``total_usd``, ``pagado_usd`` y ``saldo_pendiente_usd``."""

    def setUp(self):
        """Pedido nuevo por prueba: total 15.08 USD."""
        self.pedido = self.crear_pedido()

    def test_pedido_sin_cobros_tiene_saldo_completo(self):
        """Sin cobros, el saldo pendiente equivale al total."""
        saldo = services.saldo_pedido(self.pedido)
        self.assertEqual(saldo["total_usd"], Decimal("15.08"))
        self.assertEqual(saldo["pagado_usd"], Decimal("0.00"))
        self.assertEqual(saldo["saldo_pendiente_usd"], Decimal("15.08"))

    def test_cobro_en_usd_descuenta_directo(self):
        """Un cobro en dólares baja el saldo sin conversión."""
        services.registrar_cobro(
            self.pedido,
            monto=Decimal("5.08"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )
        saldo = services.saldo_pedido(self.pedido)
        self.assertEqual(saldo["pagado_usd"], Decimal("5.08"))
        self.assertEqual(saldo["saldo_pendiente_usd"], Decimal("10.00"))

    def test_cobro_en_ves_se_divide_por_su_tasa(self):
        """Un cobro en Bs. se convierte con la tasa registrada (400/40)."""
        _tasa()
        services.registrar_cobro(
            self.pedido,
            monto=Decimal("400.00"),
            moneda=Moneda.VES,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )
        saldo = services.saldo_pedido(self.pedido)
        self.assertEqual(saldo["pagado_usd"], Decimal("10.00"))
        self.assertEqual(saldo["saldo_pendiente_usd"], Decimal("5.08"))

    def test_cobros_mixtos_usd_y_ves_se_acumulan(self):
        """La suma mezcla dólares directos con bolívares convertidos."""
        _tasa()
        services.registrar_cobro(
            self.pedido,
            monto=Decimal("5.08"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )
        services.registrar_cobro(
            self.pedido,
            monto=Decimal("200.00"),
            moneda=Moneda.VES,
            metodo=MetodoCobro.TRANSFERENCIA,
            usuario=self.vendedor_l1,
        )
        saldo = services.saldo_pedido(self.pedido)
        self.assertEqual(saldo["pagado_usd"], Decimal("10.08"))
        self.assertEqual(saldo["saldo_pendiente_usd"], Decimal("5.00"))

    def test_cobro_anulado_no_cuenta_en_el_saldo(self):
        """Tras anular, el cobro desaparece de la suma de pagado."""
        cobro = services.registrar_cobro(
            self.pedido,
            monto=Decimal("15.08"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.DIVISA,
            usuario=self.vendedor_l1,
        )
        services.anular_cobro(cobro, usuario=self.vendedor_l1)

        saldo = services.saldo_pedido(self.pedido)
        self.assertEqual(saldo["pagado_usd"], Decimal("0.00"))
        self.assertEqual(saldo["saldo_pendiente_usd"], Decimal("15.08"))

    def test_pedido_ves_sin_tasa_no_lanza_excepcion(self):
        """Contrato con facturación: sin tasa, el saldo nunca falla."""
        # Se crea directamente porque la matriz de precios del escenario
        # solo cotiza en USD y ``crear_pedido`` rechaza un pedido en Bs.
        pedido_ves = PedidoVenta.objects.create(
            codigo="PRE-L01-VES-SIN-TASA",
            cliente=self.cliente,
            local=self.local_l1,
            moneda=Moneda.VES,
            total=Decimal("15.08"),
        )

        saldo = services.saldo_pedido(pedido_ves)

        self.assertEqual(saldo["total_usd"], Decimal("15.08"))
        self.assertEqual(saldo["pagado_usd"], Decimal("0.00"))
        self.assertEqual(saldo["saldo_pendiente_usd"], Decimal("15.08"))


class RegistrarCobroTest(PedidoFixturesMixin, TestCase):
    """Validaciones de registro de cobro (RF-42)."""

    def setUp(self):
        """Pedido nuevo por prueba: total 15.08 USD."""
        self.pedido = self.crear_pedido()

    def test_cobro_en_ves_sin_tasa_vigente_se_rechaza(self):
        """Sin ``TasaCambio`` registrada, el cobro en Bs. falla claro."""
        with self.assertRaises(ValueError):
            services.registrar_cobro(
                self.pedido,
                monto=Decimal("100.00"),
                moneda=Moneda.VES,
                metodo=MetodoCobro.EFECTIVO,
                usuario=self.vendedor_l1,
            )

    def test_cobro_en_ves_toma_la_tasa_vigente_automatica(self):
        """Si no se envía tasa, se aplica la vigente registrada."""
        tasa = _tasa()
        cobro = services.registrar_cobro(
            self.pedido,
            monto=Decimal("400.00"),
            moneda=Moneda.VES,
            metodo=MetodoCobro.TRANSFERENCIA,
            usuario=self.vendedor_l1,
        )
        self.assertEqual(cobro.tasa_aplicada, tasa)

    def test_cobro_en_ves_usa_su_propia_tasa_para_el_control_de_saldo(self):
        """El cobro se convierte con la tasa vigente, no con la anterior."""
        _tasa(Decimal("40.0000"))
        services.registrar_cobro(
            self.pedido,
            monto=Decimal("400.00"),  # 400 Bs / 40 = 10 USD
            moneda=Moneda.VES,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )
        _tasa(Decimal("50.0000"))  # el cambio sube a 50 Bs/USD

        # 250 Bs / 50 = 5 USD, dentro del saldo de 5.08 USD restante.
        cobro = services.registrar_cobro(
            self.pedido,
            monto=Decimal("250.00"),
            moneda=Moneda.VES,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )

        self.assertEqual(cobro.monto, Decimal("250.00"))
        saldo = services.saldo_pedido(self.pedido)
        self.assertEqual(saldo["pagado_usd"], Decimal("15.00"))
        self.assertEqual(saldo["saldo_pendiente_usd"], Decimal("0.08"))

    def test_abonos_parciales_acumulan(self):
        """Dos abonos parciales bajan el saldo progresivamente."""
        services.registrar_cobro(
            self.pedido,
            monto=Decimal("5.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )
        services.registrar_cobro(
            self.pedido,
            monto=Decimal("5.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.PUNTO,
            usuario=self.vendedor_l1,
        )
        saldo = services.saldo_pedido(self.pedido)
        self.assertEqual(saldo["pagado_usd"], Decimal("10.00"))
        self.assertEqual(saldo["saldo_pendiente_usd"], Decimal("5.08"))

    def test_pago_total_exacto_si_se_admite(self):
        """Cobrar el total exacto está permitido."""
        cobro = services.registrar_cobro(
            self.pedido,
            monto=Decimal("15.08"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )
        self.assertEqual(cobro.monto, Decimal("15.08"))

    def test_sobrepago_se_rechaza(self):
        """No se puede cobrar más del saldo pendiente."""
        with self.assertRaises(ValueError):
            services.registrar_cobro(
                self.pedido,
                monto=Decimal("15.09"),
                moneda=Moneda.USD,
                metodo=MetodoCobro.DIVISA,
                usuario=self.vendedor_l1,
            )

    def test_monto_cero_se_rechaza(self):
        """El monto debe ser estrictamente positivo."""
        with self.assertRaises(ValueError):
            services.registrar_cobro(
                self.pedido,
                monto=Decimal("0.00"),
                moneda=Moneda.USD,
                metodo=MetodoCobro.EFECTIVO,
                usuario=self.vendedor_l1,
            )

    def test_monto_no_numerico_se_rechaza(self):
        """Un monto no numérico se traduce en ``ValueError`` (400)."""
        with self.assertRaises(ValueError):
            services.registrar_cobro(
                self.pedido,
                monto="no-es-numero",
                moneda=Moneda.USD,
                metodo=MetodoCobro.EFECTIVO,
                usuario=self.vendedor_l1,
            )

    def test_moneda_no_admitida_se_rechaza(self):
        """Solo se admiten las monedas del catálogo (USD y VES)."""
        with self.assertRaises(ValueError):
            services.registrar_cobro(
                self.pedido,
                monto=Decimal("1.00"),
                moneda="EUR",
                metodo=MetodoCobro.EFECTIVO,
                usuario=self.vendedor_l1,
            )

    def test_metodo_no_admitido_se_rechaza(self):
        """Solo se admiten los métodos de pago del catálogo."""
        with self.assertRaises(ValueError):
            services.registrar_cobro(
                self.pedido,
                monto=Decimal("1.00"),
                moneda=Moneda.USD,
                metodo="BITCOIN",
                usuario=self.vendedor_l1,
            )

    def test_cobro_sobre_pedido_anulado_se_rechaza(self):
        """Un pedido anulado no admite nuevos cobros."""
        pedido = services.anular_pedido(
            self.pedido, motivo="Sin producto", usuario=self.admin
        )
        self.assertEqual(pedido.estado, EstadoPedido.ANULADO)

        with self.assertRaises(ValueError):
            services.registrar_cobro(
                pedido,
                monto=Decimal("1.00"),
                moneda=Moneda.USD,
                metodo=MetodoCobro.EFECTIVO,
                usuario=self.vendedor_l1,
            )

    def test_vendedor_de_otro_local_no_puede_cobrar(self):
        """El alcance multi-local rechaza con ``PermissionDenied``."""
        with self.assertRaises(PermissionDenied):
            services.registrar_cobro(
                self.pedido,
                monto=Decimal("1.00"),
                moneda=Moneda.USD,
                metodo=MetodoCobro.EFECTIVO,
                usuario=self.vendedor_l2,
            )

    def test_llamada_interna_sin_usuario_no_valida_alcance(self):
        """``usuario=None`` (uso interno) se salta la validación de local."""
        cobro = services.registrar_cobro(
            self.pedido,
            monto=Decimal("1.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=None,
        )
        self.assertTrue(cobro.activo)

    def test_referencia_se_recorta(self):
        """La referencia bancaria se guarda sin espacios sobrantes."""
        cobro = services.registrar_cobro(
            self.pedido,
            monto=Decimal("1.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.TRANSFERENCIA,
            referencia="  REF-001  ",
            usuario=self.vendedor_l1,
        )
        self.assertEqual(cobro.referencia, "REF-001")


class AnularCobroTest(PedidoFixturesMixin, TestCase):
    """Baja lógica de cobros y su efecto en el saldo (RF-42)."""

    def setUp(self):
        """Pedido y cobro de 5.00 USD por prueba."""
        self.pedido = self.crear_pedido()
        self.cobro = services.registrar_cobro(
            self.pedido,
            monto=Decimal("5.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )

    def test_anular_cobro_es_baja_logica(self):
        """El registro sigue existiendo con ``activo=False`` y fecha."""
        services.anular_cobro(self.cobro, usuario=self.vendedor_l1)
        self.cobro.refresh_from_db()

        self.assertFalse(self.cobro.activo)
        self.assertIsNotNone(self.cobro.anulado_en)
        self.assertTrue(Cobro.objects.filter(pk=self.cobro.pk).exists())

    def test_anular_cobro_dos_veces_falla(self):
        """La segunda anulación se rechaza con ``ValueError``."""
        services.anular_cobro(self.cobro, usuario=self.vendedor_l1)

        with self.assertRaises(ValueError):
            services.anular_cobro(self.cobro, usuario=self.vendedor_l1)

    def test_vendedor_de_otro_local_no_puede_anular(self):
        """El alcance multi-local también protege la anulación."""
        with self.assertRaises(PermissionDenied):
            services.anular_cobro(self.cobro, usuario=self.vendedor_l2)

    def test_anular_restaura_el_saldo_del_pedido(self):
        """Al anular, el saldo pendiente vuelve al total del pedido."""
        services.anular_cobro(self.cobro, usuario=self.vendedor_l1)

        saldo = services.saldo_pedido(self.pedido)
        self.assertEqual(saldo["pagado_usd"], Decimal("0.00"))
        self.assertEqual(saldo["saldo_pendiente_usd"], Decimal("15.08"))


class ListarCobrosTest(PedidoFixturesMixin, TestCase):
    """Alcance multi-local y filtros del listado de cobros (RF-42)."""

    def test_vendedor_l1_no_ve_cobros_de_pedidos_de_l02(self):
        """El listado solo alcanza los cobros de sus propios locales."""
        pedido_l1 = self.crear_pedido()
        services.registrar_cobro(
            pedido_l1,
            monto=Decimal("1.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )
        pedido_l2 = self.crear_pedido(usuario=self.vendedor_l2, local=self.local_l2)
        services.registrar_cobro(
            pedido_l2,
            monto=Decimal("2.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l2,
        )

        visibles = list(services.listar_cobros(self.vendedor_l1))
        self.assertEqual([c.monto for c in visibles], [Decimal("1.00")])

    def test_global_ve_todos_los_cobros(self):
        """Un usuario con alcance global ve los cobros de las dos sedes."""
        pedido_l1 = self.crear_pedido()
        services.registrar_cobro(
            pedido_l1,
            monto=Decimal("1.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )
        pedido_l2 = self.crear_pedido(usuario=self.vendedor_l2, local=self.local_l2)
        services.registrar_cobro(
            pedido_l2,
            monto=Decimal("2.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l2,
        )

        self.assertEqual(services.listar_cobros(self.admin).count(), 2)

    def test_filtro_por_pedido(self):
        """El filtro ``pedido_venta`` aísla los cobros de un pedido."""
        services.registrar_cobro(
            self.crear_pedido(),
            monto=Decimal("1.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )
        otro_pedido = self.crear_pedido()
        services.registrar_cobro(
            otro_pedido,
            monto=Decimal("2.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )

        filtrados = services.listar_cobros(self.admin, pedido_venta=otro_pedido)
        self.assertEqual(filtrados.count(), 1)
        self.assertEqual(filtrados.first().monto, Decimal("2.00"))

    def test_filtro_por_moneda(self):
        """El filtro ``moneda`` separa dólares de bolívares."""
        pedido = self.crear_pedido()
        _tasa()
        services.registrar_cobro(
            pedido,
            monto=Decimal("1.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )
        services.registrar_cobro(
            pedido,
            monto=Decimal("40.00"),
            moneda=Moneda.VES,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )

        self.assertEqual(
            services.listar_cobros(self.admin, moneda=Moneda.USD).count(), 1
        )
        self.assertEqual(
            services.listar_cobros(self.admin, moneda=Moneda.VES).count(), 1
        )

    def test_moneda_no_admitida_falla(self):
        """Una moneda fuera del catálogo se rechaza con ``ValueError``."""
        with self.assertRaises(ValueError):
            services.listar_cobros(self.admin, moneda="EUR")

    def test_metodo_no_admitido_falla(self):
        """Un método fuera del catálogo se rechaza con ``ValueError``."""
        with self.assertRaises(ValueError):
            services.listar_cobros(self.admin, metodo="BITCOIN")

    def test_local_fuera_de_alcance_falla(self):
        """Filtrar por un local no operable se rechaza con 403."""
        with self.assertRaises(PermissionDenied):
            services.listar_cobros(self.vendedor_l1, local=self.local_l2)

    def test_cobro_anulado_no_aparece_en_el_listado(self):
        """El listado solo devuelve cobros con ``activo=True``."""
        pedido = self.crear_pedido()
        cobro = services.registrar_cobro(
            pedido,
            monto=Decimal("1.00"),
            moneda=Moneda.USD,
            metodo=MetodoCobro.EFECTIVO,
            usuario=self.vendedor_l1,
        )
        services.anular_cobro(cobro, usuario=self.vendedor_l1)

        self.assertEqual(services.listar_cobros(self.admin).count(), 0)


@override_settings(ROOT_URLCONF=__name__)
class CobroAPITest(PedidoFixturesMixin, APITestCase):
    """Endpoints de ``/api/v1/sales/cobros/`` (RF-42)."""

    def setUp(self):
        """Cliente autenticado como administrador y pedido de 15.08 USD."""
        self.client = APIClient()
        self.client.force_authenticate(user=self.admin)
        self.pedido = self.crear_pedido()

    def _registrar(self, **overrides):
        """Envía un ``POST`` de cobro con valores por defecto válidos."""
        datos = {
            "pedido": self.pedido.pk,
            "monto": "5.00",
            "moneda": "USD",
            "metodo": "EFECTIVO",
        }
        datos.update(overrides)
        return self.client.post("/api/v1/sales/cobros/", datos, format="json")

    def test_registrar_cobro_por_api(self):
        """Alta de cobro con los campos derivados del pedido."""
        respuesta = self._registrar(referencia="REF-001")

        self.assertEqual(respuesta.status_code, status.HTTP_201_CREATED)
        self.assertEqual(respuesta.data["monto"], "5.00")
        self.assertEqual(respuesta.data["pedido_venta"], self.pedido.pk)
        self.assertEqual(respuesta.data["pedido_codigo"], self.pedido.codigo)
        self.assertEqual(respuesta.data["local_codigo"], "L01")

    def test_listar_cobros_por_api(self):
        """El listado arranca vacío para un pedido sin cobros."""
        respuesta = self.client.get("/api/v1/sales/cobros/")

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.data["count"], 0)

    def test_filtro_por_pedido_por_api(self):
        """``?pedido=`` acota el listado a ese pedido."""
        self._registrar(monto="1.00")
        otro_pedido = self.crear_pedido()
        self._registrar(monto="2.00", pedido=otro_pedido.pk)

        respuesta = self.client.get(f"/api/v1/sales/cobros/?pedido={self.pedido.pk}")

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.data["count"], 1)
        self.assertEqual(respuesta.data["results"][0]["monto"], "1.00")

    def test_saldo_por_api(self):
        """La acción ``saldo`` devuelve el resumen en USD del pedido."""
        respuesta = self.client.get(
            f"/api/v1/sales/cobros/saldo/?pedido={self.pedido.pk}"
        )

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.data["pedido"], self.pedido.pk)
        self.assertEqual(respuesta.data["codigo"], self.pedido.codigo)
        self.assertEqual(respuesta.data["total_usd"], "15.08")
        self.assertEqual(respuesta.data["pagado_usd"], "0.00")
        self.assertEqual(respuesta.data["saldo_pendiente_usd"], "15.08")

    def test_saldo_refleja_los_cobros_registrados(self):
        """El resumen descuenta lo ya cobrado vía la API."""
        self._registrar(monto="5.08")

        respuesta = self.client.get(
            f"/api/v1/sales/cobros/saldo/?pedido={self.pedido.pk}"
        )

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.data["pagado_usd"], "5.08")
        self.assertEqual(respuesta.data["saldo_pendiente_usd"], "10.00")

    def test_vendedor_del_local_consulta_saldo(self):
        """El vendedor del local del pedido sí puede consultar el saldo."""
        self.client.force_authenticate(user=self.vendedor_l1)

        respuesta = self.client.get(
            f"/api/v1/sales/cobros/saldo/?pedido={self.pedido.pk}"
        )

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)

    def test_vendedor_de_otro_local_no_consulta_saldo(self):
        """El saldo respeta el alcance multi-local del usuario (403)."""
        self.client.force_authenticate(user=self.vendedor_l2)

        respuesta = self.client.get(
            f"/api/v1/sales/cobros/saldo/?pedido={self.pedido.pk}"
        )

        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)

    def test_saldo_sin_pedido_devuelve_400(self):
        """Sin el parámetro ``pedido`` la acción responde 400."""
        respuesta = self.client.get("/api/v1/sales/cobros/saldo/")

        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("detail", respuesta.data)

    def test_saldo_con_pedido_inexistente_devuelve_404(self):
        """Un pedido inexistente se responde como 404."""
        respuesta = self.client.get("/api/v1/sales/cobros/saldo/?pedido=999999")

        self.assertEqual(respuesta.status_code, status.HTTP_404_NOT_FOUND)

    def test_sobrepago_por_api_devuelve_400(self):
        """El ``ValueError`` del servicio se traduce en un 400 de DRF."""
        respuesta = self._registrar(monto="15.09")

        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("detail", respuesta.data)

    def test_anular_cobro_por_api(self):
        """La acción ``anular`` aplica la baja lógica."""
        cobro_id = self._registrar().data["id"]

        respuesta = self.client.post(f"/api/v1/sales/cobros/{cobro_id}/anular/")

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(respuesta.data["anulado_en"])

    def test_vendedor_no_puede_anular_cobro(self):
        """El rol vendedor no posee ``sales.cobro.anular`` (403)."""
        self.client.force_authenticate(user=self.vendedor_l1)
        cobro_id = self._registrar().data["id"]

        respuesta = self.client.post(f"/api/v1/sales/cobros/{cobro_id}/anular/")

        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)

    def test_operario_no_puede_registrar_cobro(self):
        """El rol operario no posee ``sales.cobro.registrar`` (403)."""
        self.client.force_authenticate(user=self.operario_l1)

        respuesta = self._registrar()

        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)

    def test_operario_no_puede_ver_cobros(self):
        """El rol operario no posee ``sales.cobro.ver`` (403)."""
        self.client.force_authenticate(user=self.operario_l1)

        respuesta = self.client.get("/api/v1/sales/cobros/")

        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)

    def test_patch_no_esta_permitido(self):
        """Los cobros no se editan: PATCH responde 405."""
        cobro_id = self._registrar().data["id"]

        respuesta = self.client.patch(
            f"/api/v1/sales/cobros/{cobro_id}/", {"monto": "9.99"}
        )

        self.assertEqual(respuesta.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    def test_delete_no_esta_permitido(self):
        """Los cobros no se borran: DELETE responde 405."""
        cobro_id = self._registrar().data["id"]

        respuesta = self.client.delete(f"/api/v1/sales/cobros/{cobro_id}/")

        self.assertEqual(respuesta.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
