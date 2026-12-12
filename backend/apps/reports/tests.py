"""Pruebas del módulo reportes (RF-56)."""

from datetime import timedelta
from decimal import Decimal

from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from backend.apps.catalog.choices import TipoCategoria
from backend.apps.catalog.models import Categoria, Material, UnidadMedida
from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario
from backend.apps.inventory.models import NivelMinimo, Stock
from backend.apps.sales.choices import EstadoPedido
from backend.apps.sales.models import Cliente, PedidoVenta

DASHBOARD_URL = "/api/v1/reports/dashboard/"
METRICAS_URL = "/api/v1/reports/metrics/"


class ReportesApiTest(APITestCase):
    """Alcance por local, permisos y cálculos de los reportes."""

    @classmethod
    def setUpTestData(cls):
        """Crea dos locales, dos usuarios y un pedido por local."""
        cls.local_1 = Local.objects.create(codigo="R01", nombre="Local 1")
        local_2 = Local.objects.create(codigo="R02", nombre="Local 2")
        cls.admin = Usuario.objects.create_user(
            nombre_usuario="admin_rep",
            correo="admin.rep@dll.test",
            password="x",
            rol=RolUsuario.ADMINISTRADOR,
            es_global=True,
        )
        cls.vendedor = Usuario.objects.create_user(
            nombre_usuario="vendedor_rep",
            correo="vendedor.rep@dll.test",
            password="x",
            rol=RolUsuario.VENDEDOR,
            local=cls.local_1,
        )
        cliente = Cliente.objects.create(nombre="Cliente de prueba")
        ayer = timezone.localdate() - timedelta(days=1)
        for codigo, local in (("P-1", cls.local_1), ("P-2", local_2)):
            PedidoVenta.objects.create(
                codigo=codigo,
                cliente=cliente,
                local=local,
                estado=EstadoPedido.EN_PRODUCCION,
                total=Decimal("10.00"),
                confirmado_en=timezone.now(),
                fecha_compromiso=ayer,
            )

    def test_dashboard_sin_sesion_se_rechaza(self):
        """Sin autenticación no se entrega información."""
        respuesta = self.client.get(DASHBOARD_URL)
        self.assertEqual(respuesta.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_dashboard_vendedor_ve_solo_su_local(self):
        """Un usuario no global solo ve los datos de su local."""
        self.client.force_authenticate(self.vendedor)
        datos = self.client.get(DASHBOARD_URL).json()
        self.assertEqual(datos["ventas_hoy"]["pedidos"], 1)
        self.assertEqual(datos["pedidos_en_produccion"]["cantidad"], 1)
        self.assertEqual(datos["pedidos_en_produccion"]["atrasados"], 1)

    def test_dashboard_global_suma_todos_los_locales(self):
        """Un usuario global ve los totales de todos los locales."""
        self.client.force_authenticate(self.admin)
        datos = self.client.get(DASHBOARD_URL).json()
        self.assertEqual(
            datos["ventas_hoy"]["totales"],
            [{"moneda": "USD", "total": "20.00"}],
        )

    def test_metricas_vendedor_se_rechaza(self):
        """Las métricas generales son solo para administradores."""
        self.client.force_authenticate(self.vendedor)
        respuesta = self.client.get(METRICAS_URL)
        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)

    def test_metricas_administrador_obtiene_resumen(self):
        """El SQL de las métricas corre sobre los esquemas reales."""
        self.client.force_authenticate(self.admin)
        ahora = timezone.now()
        respuesta = self.client.get(
            METRICAS_URL, {"anio": ahora.year, "mes": ahora.month}
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.json()["usuarios_nuevos"], 2)

    def test_metricas_mes_invalido_se_rechaza(self):
        """Un mes fuera de rango devuelve error de validación."""
        self.client.force_authenticate(self.admin)
        respuesta = self.client.get(METRICAS_URL, {"mes": 13})
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)

    def test_dashboard_stock_en_el_minimo_es_critico(self):
        """Un saldo igual al mínimo aparece como stock crítico."""
        material = Material.objects.create(
            codigo="REP-001",
            nombre="Tela",
            categoria=Categoria.objects.create(
                nombre="Telas rep", tipo=TipoCategoria.MATERIAL
            ),
            unidad_medida=UnidadMedida.objects.create(
                codigo="mr", nombre="Metro rep"
            ),
        )
        Stock.objects.create(
            local=self.local_1, material=material, cantidad_disponible=5
        )
        NivelMinimo.objects.create(
            local=self.local_1,
            material=material,
            cantidad_minima_alerta=5,
        )
        self.client.force_authenticate(self.vendedor)
        stock = self.client.get(DASHBOARD_URL).json()["stock_critico"]
        self.assertEqual(stock["cantidad"], 1)
        self.assertEqual(stock["sin_existencia"], 0)
