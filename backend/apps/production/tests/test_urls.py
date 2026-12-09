"""Pruebas del ensamblado de rutas del módulo producción (Hito 2)."""

from django.test import SimpleTestCase
from django.urls import resolve

from backend.apps.production.views_maquina import MaquinaViewSet
from backend.apps.production.views_operacion import OperacionMaquinaViewSet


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
