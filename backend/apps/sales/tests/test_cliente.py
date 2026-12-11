"""Pruebas del dominio clientes (RF-36).

Reutiliza los escenarios de ``PedidoFixturesMixin`` (locales, usuarios,
catálogo y helper de pedidos) para no duplicar fixtures.
"""

from django.test import TestCase, override_settings
from django.urls import include, path
from rest_framework import status
from rest_framework.routers import DefaultRouter
from rest_framework.test import APIClient, APITestCase

from backend.apps.sales import services
from backend.apps.sales.models import Cliente
from backend.apps.sales.tests.test_pedido import PedidoFixturesMixin
from backend.apps.sales.views_cliente import ClienteViewSet

# Router propio para las pruebas de API: ``sales/urls.py`` (Hito 2) todavía
# no registra los viewsets de clientes, igual que hace ``test_pedido.py``.
router = DefaultRouter()
router.register(r"clientes", ClienteViewSet, basename="test-cliente")
urlpatterns = [
    path("api/v1/sales/", include(router.urls)),
]


class ClienteServiceTest(PedidoFixturesMixin, TestCase):
    """CRUD de clientes, normalización de RIF y baja lógica (RF-36)."""

    def test_listar_clientes_solo_devuelve_activos(self):
        """Un cliente dado de baja no aparece en el listado."""
        services.desactivar_cliente(self.cliente, usuario=self.admin)
        visibles = list(services.listar_clientes(self.admin))
        self.assertNotIn(self.cliente, visibles)

    def test_obtener_cliente_inactivo_no_existe(self):
        """``obtener_cliente`` excluye los registros inactivos."""
        services.desactivar_cliente(self.cliente, usuario=self.admin)
        with self.assertRaises(Cliente.DoesNotExist):
            services.obtener_cliente(self.admin, self.cliente.pk)

    def test_busqueda_por_nombre(self):
        """El parámetro ``search`` cruza el nombre del cliente."""
        services.crear_cliente(self.admin, nombre="Pedro Pérez")
        encontrados = list(services.listar_clientes(self.admin, search="pedro"))
        self.assertEqual([c.nombre for c in encontrados], ["Pedro Pérez"])

    def test_busqueda_por_rif_telefono_y_correo(self):
        """``search`` también alcanza RIF, teléfono y correo."""
        services.crear_cliente(
            self.admin,
            nombre="Empresa ACME",
            rif="J-99999999-1",
            telefono="0414-1234567",
            correo="acme@ejemplo.com",
        )
        self.assertIn(
            "Empresa ACME",
            [c.nombre for c in services.listar_clientes(self.admin, search="99999")],
        )
        self.assertIn(
            "Empresa ACME",
            [c.nombre for c in services.listar_clientes(self.admin, search="0414")],
        )
        self.assertIn(
            "Empresa ACME",
            [c.nombre for c in services.listar_clientes(self.admin, search="acme@")],
        )

    def test_filtro_con_rif_separa_consumidor_final(self):
        """``con_rif`` distingue clientes con RIF de consumidor final."""
        services.crear_cliente(self.admin, nombre="Sin RIF")
        con_rif = list(services.listar_clientes(self.admin, con_rif=True))
        sin_rif = list(services.listar_clientes(self.admin, con_rif=False))

        self.assertEqual([c.nombre for c in con_rif], ["Cliente Mostrador"])
        self.assertEqual([c.nombre for c in sin_rif], ["Sin RIF"])

    def test_rif_vacio_se_normaliza_a_consumidor_final(self):
        """``rif`` vacío o en blanco se guarda como ``None``."""
        cliente = services.crear_cliente(
            self.vendedor_l1, nombre="Mostrador", rif="   "
        )
        self.assertIsNone(cliente.rif)

    def test_rif_duplicado_activo_se_rechaza(self):
        """No se pueden crear dos clientes activos con el mismo RIF."""
        with self.assertRaises(ValueError):
            services.crear_cliente(self.admin, nombre="Duplicado", rif=self.cliente.rif)

    def test_rif_duplicado_permitido_si_el_anterior_esta_dado_de_baja(self):
        """Tras la baja lógica el RIF queda libre para reutilizarse."""
        services.desactivar_cliente(self.cliente, usuario=self.admin)
        cliente = services.crear_cliente(
            self.admin, nombre="Reutilizado", rif="J-12345678-9"
        )
        self.assertTrue(cliente.activo)

    def test_actualizar_no_choca_con_su_propio_rif(self):
        """Editar sin cambiar el RIF no dispara la validación de duplicado."""
        cliente = services.actualizar_cliente(
            self.cliente,
            datos={"telefono": "0414-0000000"},
            usuario=self.admin,
        )
        self.assertEqual(cliente.telefono, "0414-0000000")
        self.assertEqual(cliente.rif, "J-12345678-9")

    def test_actualizar_con_rif_de_otro_cliente_falla(self):
        """No se puede heredar el RIF de un cliente activo distinto."""
        otro = services.crear_cliente(
            self.admin, nombre="Otro Cliente", rif="J-11111111-2"
        )
        with self.assertRaises(ValueError):
            services.actualizar_cliente(
                self.cliente, datos={"rif": otro.rif}, usuario=self.admin
            )

    def test_desactivar_es_baja_logica(self):
        """El registro sigue existiendo con ``activo=False``."""
        services.desactivar_cliente(self.cliente, usuario=self.admin)
        self.cliente.refresh_from_db()
        self.assertFalse(self.cliente.activo)
        self.assertTrue(Cliente.objects.filter(pk=self.cliente.pk).exists())


class HistorialPedidosClienteTest(PedidoFixturesMixin, TestCase):
    """El historial de pedidos respeta el alcance multi-local (RF-36)."""

    def test_vendedor_l1_ve_solo_pedidos_de_su_local(self):
        """Un usuario de L01 solo ve los pedidos hechos en L01."""
        pedido_l1 = self.crear_pedido()
        self.crear_pedido(usuario=self.vendedor_l2, local=self.local_l2)

        visibles = list(
            services.historial_pedidos_cliente(self.vendedor_l1, self.cliente)
        )
        self.assertEqual(visibles, [pedido_l1])

    def test_global_ve_los_pedidos_de_todos_los_locales(self):
        """Un usuario con alcance global ve los pedidos de las dos sedes."""
        self.crear_pedido()
        self.crear_pedido(usuario=self.vendedor_l2, local=self.local_l2)

        total = services.historial_pedidos_cliente(self.admin, self.cliente).count()
        self.assertEqual(total, 2)

    def test_pedido_dado_de_baja_no_aparece_en_el_historial(self):
        """El filtro ``activo=True`` excluye los pedidos dados de baja."""
        pedido = self.crear_pedido()
        pedido.activo = False
        pedido.save(update_fields=["activo", "actualizado_en"])

        visibles = list(
            services.historial_pedidos_cliente(self.vendedor_l1, self.cliente)
        )
        self.assertEqual(visibles, [])

    def test_historial_solo_del_cliente_pedido(self):
        """El historial no mezcla pedidos de otros clientes."""
        self.crear_pedido()
        otro_cliente = services.crear_cliente(self.admin, nombre="Otro")
        pedidos_ajenos = services.historial_pedidos_cliente(
            self.vendedor_l1, otro_cliente
        )
        self.assertEqual(list(pedidos_ajenos), [])


@override_settings(ROOT_URLCONF=__name__)
class ClienteAPITest(PedidoFixturesMixin, APITestCase):
    """Endpoints de ``/api/v1/sales/clientes/`` (RF-36)."""

    def setUp(self):
        """Cliente autenticado como administrador (estado por test)."""
        self.client = APIClient()
        self.client.force_authenticate(user=self.admin)

    def test_listar_clientes_por_api(self):
        respuesta = self.client.get("/api/v1/sales/clientes/")
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.data["count"], 1)

    def test_busqueda_por_api(self):
        respuesta = self.client.get("/api/v1/sales/clientes/", {"search": "mostrador"})
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.data["count"], 1)

    def test_filtro_con_rif_verdadero_por_api(self):
        """``?con_rif=true`` devuelve solo clientes con RIF."""
        services.crear_cliente(self.admin, nombre="Sin RIF")

        respuesta = self.client.get("/api/v1/sales/clientes/", {"con_rif": "true"})

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.data["count"], 1)
        self.assertEqual(respuesta.data["results"][0]["rif"], "J-12345678-9")

    def test_filtro_con_rif_falso_por_api(self):
        """``?con_rif=false`` devuelve solo consumidores finales."""
        services.crear_cliente(self.admin, nombre="Sin RIF")

        respuesta = self.client.get("/api/v1/sales/clientes/", {"con_rif": "false"})

        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.data["count"], 1)
        self.assertIsNone(respuesta.data["results"][0]["rif"])

    def test_crear_cliente_por_api(self):
        respuesta = self.client.post(
            "/api/v1/sales/clientes/",
            {"nombre": "Empresa ACME", "rif": "J-99999999-1"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_201_CREATED)
        self.assertEqual(respuesta.data["rif"], "J-99999999-1")
        self.assertEqual(respuesta.data["nombre"], "Empresa ACME")

    def test_rif_duplicado_por_api_devuelve_400(self):
        """El ``ValueError`` del servicio se traduce en un 400 de DRF."""
        respuesta = self.client.post(
            "/api/v1/sales/clientes/",
            {"nombre": "Duplicado", "rif": "J-12345678-9"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("detail", respuesta.data)

    def test_actualizar_cliente_por_api(self):
        cliente = services.crear_cliente(self.admin, nombre="Editable")
        respuesta = self.client.patch(
            f"/api/v1/sales/clientes/{cliente.pk}/",
            {"telefono": "0424-9998877"},
            format="json",
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.data["telefono"], "0424-9998877")

    def test_desactivar_cliente_por_api(self):
        cliente = services.crear_cliente(self.admin, nombre="Borrable")
        respuesta = self.client.delete(f"/api/v1/sales/clientes/{cliente.pk}/")
        self.assertEqual(respuesta.status_code, status.HTTP_204_NO_CONTENT)
        cliente.refresh_from_db()
        self.assertFalse(cliente.activo)

    def test_detalle_de_cliente_por_api(self):
        respuesta = self.client.get(f"/api/v1/sales/clientes/{self.cliente.pk}/")
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(respuesta.data["rif"], "J-12345678-9")

    def test_historial_de_pedidos_por_api(self):
        self.crear_pedido()
        respuesta = self.client.get(
            f"/api/v1/sales/clientes/{self.cliente.pk}/pedidos/"
        )
        self.assertEqual(respuesta.status_code, status.HTTP_200_OK)
        self.assertEqual(len(respuesta.data), 1)

    def test_operario_no_puede_crear_cliente(self):
        """El rol operario solo tiene ``sales.pedido.ver`` (403)."""
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.post(
            "/api/v1/sales/clientes/", {"nombre": "No Autorizado"}, format="json"
        )
        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)

    def test_operario_no_puede_listar_clientes(self):
        """El rol operario solo tiene ``sales.pedido.ver`` (403)."""
        self.client.force_authenticate(user=self.operario_l1)
        respuesta = self.client.get("/api/v1/sales/clientes/")
        self.assertEqual(respuesta.status_code, status.HTTP_403_FORBIDDEN)

    def test_cliente_inexistente_por_api_devuelve_404(self):
        respuesta = self.client.get("/api/v1/sales/clientes/999999/")
        self.assertEqual(respuesta.status_code, status.HTTP_404_NOT_FOUND)
