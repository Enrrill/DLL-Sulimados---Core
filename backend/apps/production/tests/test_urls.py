"""Pruebas del ensamblado de rutas del módulo producción (Hito 2)."""

from django.test import SimpleTestCase
from django.urls import resolve

from backend.apps.production.views_consumo import ConsumoMaterialViewSet
from backend.apps.production.views_maquina import MaquinaViewSet
from backend.apps.production.views_operacion import OperacionMaquinaViewSet
from backend.apps.production.views_orden import OrdenProduccionViewSet
from backend.apps.production.views_paso import PasoProduccionViewSet


class ProductionUrlsTest(SimpleTestCase):
    """Verifica que los viewsets disponibles queden montados en la API."""

    def test_maquinas_montadas_en_la_api(self):
        """``/api/v1/production/maquinas/`` resuelve al ``MaquinaViewSet``."""
        match = resolve("/api/v1/production/maquinas/")

        self.assertIs(match.func.cls, MaquinaViewSet)
        self.assertEqual(match.func.actions, {"get": "list", "post": "create"})

    def test_accion_estado_maquina_montada(self):
        """``/api/v1/production/maquinas/{id}/estado/`` resuelve a la acción."""
        match = resolve("/api/v1/production/maquinas/1/estado/")

        self.assertIs(match.func.cls, MaquinaViewSet)
        self.assertEqual(match.func.actions, {"patch": "estado"})

    def test_operaciones_montadas_en_la_api(self):
        """``/api/v1/production/operaciones/`` resuelve a las operaciones."""
        match = resolve("/api/v1/production/operaciones/")

        self.assertIs(match.func.cls, OperacionMaquinaViewSet)
        self.assertEqual(match.func.actions, {"get": "list", "post": "create"})

    def test_ordenes_montadas_en_la_api(self):
        """``/api/v1/production/ordenes/`` resuelve al CRUD de órdenes."""
        match = resolve("/api/v1/production/ordenes/")

        self.assertIs(match.func.cls, OrdenProduccionViewSet)
        self.assertEqual(match.func.actions, {"get": "list", "post": "create"})

    def test_detalle_de_orden_montado(self):
        """``/api/v1/production/ordenes/{id}/`` resuelve al detalle."""
        match = resolve("/api/v1/production/ordenes/1/")

        self.assertIs(match.func.cls, OrdenProduccionViewSet)
        self.assertEqual(match.url_name, "production-orden-detail")

    def test_acciones_de_orden_montadas(self):
        """Las acciones del ciclo de vida de la orden quedan expuestas."""
        for accion in ("iniciar", "cerrar", "anular"):
            with self.subTest(accion=accion):
                match = resolve(f"/api/v1/production/ordenes/1/{accion}/")

                self.assertIs(match.func.cls, OrdenProduccionViewSet)
                self.assertEqual(match.func.actions, {"post": accion})

    def test_pasos_montados_en_la_api(self):
        """``/api/v1/production/pasos/`` resuelve al CRUD de pasos."""
        match = resolve("/api/v1/production/pasos/")

        self.assertIs(match.func.cls, PasoProduccionViewSet)
        self.assertEqual(match.func.actions, {"get": "list", "post": "create"})

    def test_acciones_de_paso_montadas(self):
        """Las acciones de operación del paso quedan expuestas."""
        for accion in ("iniciar", "terminar", "asignar"):
            with self.subTest(accion=accion):
                match = resolve(f"/api/v1/production/pasos/1/{accion}/")

                self.assertIs(match.func.cls, PasoProduccionViewSet)
                self.assertEqual(match.func.actions, {"post": accion})

    def test_consumos_montados_en_la_api(self):
        """``/api/v1/production/consumos/`` resuelve al historial de consumos."""
        match = resolve("/api/v1/production/consumos/")

        self.assertIs(match.func.cls, ConsumoMaterialViewSet)
        self.assertEqual(match.func.actions, {"get": "list", "post": "create"})

    def test_detalle_de_consumo_montado(self):
        """``/api/v1/production/consumos/{id}/`` resuelve al detalle."""
        match = resolve("/api/v1/production/consumos/1/")

        self.assertIs(match.func.cls, ConsumoMaterialViewSet)
        self.assertEqual(match.url_name, "production-consumo-detail")
