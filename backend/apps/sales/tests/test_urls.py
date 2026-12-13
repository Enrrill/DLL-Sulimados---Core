"""Pruebas del ensamblado de rutas del módulo ventas (Hito 2)."""

from django.test import SimpleTestCase
from django.urls import resolve

from backend.apps.sales.views_cliente import ClienteViewSet
from backend.apps.sales.views_cobro import CobroViewSet
from backend.apps.sales.views_factura import FacturaViewSet
from backend.apps.sales.views_pedido import PedidoViewSet


class SalesUrlsTest(SimpleTestCase):
    """Verifica que los viewsets disponibles queden montados en la API."""

    def test_pedidos_montados_en_la_api(self):
        """``/api/v1/sales/pedidos/`` resuelve al ``PedidoViewSet``."""
        match = resolve("/api/v1/sales/pedidos/")

        self.assertIs(match.func.cls, PedidoViewSet)
        self.assertEqual(match.func.actions, {"get": "list", "post": "create"})

    def test_detalle_de_pedido_montado(self):
        """``/api/v1/sales/pedidos/{id}/`` resuelve al detalle."""
        match = resolve("/api/v1/sales/pedidos/1/")

        self.assertIs(match.func.cls, PedidoViewSet)
        self.assertEqual(match.url_name, "sales-pedido-detail")

    def test_acciones_de_pedido_montadas(self):
        """Las acciones de la máquina de estados quedan expuestas."""
        for accion in ("confirmar", "entregar", "facturar", "anular"):
            with self.subTest(accion=accion):
                match = resolve(f"/api/v1/sales/pedidos/1/{accion}/")

                self.assertIs(match.func.cls, PedidoViewSet)
                self.assertEqual(match.func.actions, {"post": accion})

    def test_facturas_montadas_en_la_api(self):
        """``/api/v1/sales/facturas/`` resuelve al listado de facturas."""
        match = resolve("/api/v1/sales/facturas/")

        self.assertIs(match.func.cls, FacturaViewSet)
        self.assertEqual(match.func.actions, {"get": "list"})

    def test_accion_emitir_factura_montada(self):
        """``/api/v1/sales/facturas/emitir/`` resuelve a la acción."""
        match = resolve("/api/v1/sales/facturas/emitir/")

        self.assertIs(match.func.cls, FacturaViewSet)
        self.assertEqual(match.func.actions, {"post": "emitir"})

    def test_accion_anular_factura_montada(self):
        """``/api/v1/sales/facturas/{id}/anular/`` resuelve a la acción."""
        match = resolve("/api/v1/sales/facturas/1/anular/")

        self.assertIs(match.func.cls, FacturaViewSet)
        self.assertEqual(match.func.actions, {"post": "anular"})

    def test_clientes_montados_en_la_api(self):
        """``/api/v1/sales/clientes/`` resuelve al CRUD de clientes."""
        match = resolve("/api/v1/sales/clientes/")

        self.assertIs(match.func.cls, ClienteViewSet)
        self.assertEqual(match.func.actions, {"get": "list", "post": "create"})

    def test_historial_de_pedidos_del_cliente_montado(self):
        """``/api/v1/sales/clientes/{id}/pedidos/`` resuelve a la acción."""
        match = resolve("/api/v1/sales/clientes/1/pedidos/")

        self.assertIs(match.func.cls, ClienteViewSet)
        self.assertEqual(match.func.actions, {"get": "pedidos"})

    def test_cobros_montados_en_la_api(self):
        """``/api/v1/sales/cobros/`` resuelve al listado de cobros."""
        match = resolve("/api/v1/sales/cobros/")

        self.assertIs(match.func.cls, CobroViewSet)
        self.assertEqual(match.func.actions, {"get": "list", "post": "create"})

    def test_detalle_de_cobro_montado(self):
        """``/api/v1/sales/cobros/{id}/`` resuelve al detalle."""
        match = resolve("/api/v1/sales/cobros/1/")

        self.assertIs(match.func.cls, CobroViewSet)
        self.assertEqual(match.url_name, "sales-cobro-detail")

    def test_accion_anular_cobro_montada(self):
        """``/api/v1/sales/cobros/{id}/anular/`` resuelve a la acción."""
        match = resolve("/api/v1/sales/cobros/1/anular/")

        self.assertIs(match.func.cls, CobroViewSet)
        self.assertEqual(match.func.actions, {"post": "anular"})

    def test_accion_saldo_montada(self):
        """``/api/v1/sales/cobros/saldo/`` resuelve a la acción de saldo."""
        match = resolve("/api/v1/sales/cobros/saldo/")

        self.assertIs(match.func.cls, CobroViewSet)
        self.assertEqual(match.func.actions, {"get": "saldo"})
