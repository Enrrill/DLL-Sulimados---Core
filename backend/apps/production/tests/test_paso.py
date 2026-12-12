"""Pruebas de la ruta multi-local por pasos (RF-31)."""

from django.core.exceptions import PermissionDenied
from django.test import TestCase, override_settings
from django.urls import include, path
from django.utils import timezone
from rest_framework.routers import DefaultRouter
from rest_framework.test import APITestCase

from backend.apps.hr.models import Trabajador
from backend.apps.production import services
from backend.apps.production.choices import (
    EstadoOrdenProduccion,
    EstadoPasoProduccion,
    TipoPaso,
)
from backend.apps.production.models import OrdenProduccion
from backend.apps.production.services.paso import actualizar_paso
from backend.apps.production.tests.fixtures import ProduccionFixturesMixin
from backend.apps.production.views_paso import PasoProduccionViewSet

router = DefaultRouter()
router.register(r"pasos", PasoProduccionViewSet, basename="test-paso")

urlpatterns = [
    path("api/v1/production/", include(router.urls)),
]


class AgregarPasoTest(ProduccionFixturesMixin, TestCase):
    """Alta de pasos y validaciones de la ruta."""

    def test_agregar_paso(self):
        """Crea el paso con trabajador y descripción normalizada."""
        orden = self.orden_manual()

        paso = services.agregar_paso(
            orden,
            orden_paso=1,
            tipo=TipoPaso.IMPRESION,
            local=self.local_l1,
            trabajador=self.trabajador,
            descripcion_tarea="  tiraje inicial ",
            usuario=self.operario_l1,
        )

        self.assertEqual(paso.estado, EstadoPasoProduccion.PENDIENTE)
        self.assertEqual(paso.trabajador, self.trabajador)
        self.assertEqual(paso.descripcion_tarea, "tiraje inicial")

    def test_posicion_duplicada_falla(self):
        """No admite dos pasos en la misma posición."""
        orden = self.orden_manual()
        self.crear_paso(orden, 1)

        with self.assertRaises(ValueError):
            services.agregar_paso(
                orden,
                orden_paso=1,
                tipo=TipoPaso.CORTE,
                local=self.local_l1,
                usuario=self.operario_l1,
            )

    def test_orden_terminada_no_admite_pasos(self):
        """Una orden TERMINADA no recibe pasos nuevos."""
        orden = self.orden_manual()
        OrdenProduccion.objects.filter(pk=orden.pk).update(
            estado=EstadoOrdenProduccion.TERMINADA,
            costo_total=0,
            fecha_cierre=timezone.now(),
        )
        orden.refresh_from_db()

        with self.assertRaises(ValueError):
            services.agregar_paso(
                orden,
                orden_paso=1,
                tipo=TipoPaso.CORTE,
                local=self.local_l1,
                usuario=self.admin,
            )

    def test_datos_invalidos(self):
        """Rechaza tipo desconocido, posición inválida y trabajador inactivo."""
        orden = self.orden_manual()
        Trabajador.objects.filter(pk=self.trabajador.pk).update(activo=False)
        inactivo = Trabajador.objects.get(pk=self.trabajador.pk)

        with self.assertRaises(ValueError):
            services.agregar_paso(
                orden,
                orden_paso=1,
                tipo="RARO",
                local=self.local_l1,
                usuario=self.operario_l1,
            )
        with self.assertRaises(ValueError):
            services.agregar_paso(
                orden,
                orden_paso=0,
                tipo=TipoPaso.CORTE,
                local=self.local_l1,
                usuario=self.operario_l1,
            )
        with self.assertRaises(ValueError):
            services.agregar_paso(
                orden,
                orden_paso=1,
                tipo=TipoPaso.CORTE,
                local=self.local_l1,
                trabajador=inactivo,
                usuario=self.operario_l1,
            )


class TransicionesPasoTest(ProduccionFixturesMixin, TestCase):
    """Secuencia encadenada y control de acceso por local."""

    def setUp(self):
        """Orden con dos pasos pendientes y orden manual."""
        super().setUp()
        self.orden = self.orden_manual()
        self.paso_1 = self.crear_paso(self.orden, 1, local=self.local_l1)
        self.paso_2 = self.crear_paso(
            self.orden, 2, local=self.local_l2, tipo=TipoPaso.CONFECCION
        )

    def test_no_inicia_si_el_anterior_no_termino(self):
        """El paso 2 exige que el paso 1 esté TERMINADO."""
        with self.assertRaises(ValueError):
            services.iniciar_paso(self.paso_2, usuario=self.operario_l2)

    def test_iniciar_primer_paso_pasa_orden_a_produccion(self):
        """El primer paso iniciado mueve la orden a EN_PRODUCCION."""
        paso = services.iniciar_paso(self.paso_1, usuario=self.operario_l1)

        self.orden.refresh_from_db()
        self.assertEqual(paso.estado, EstadoPasoProduccion.EN_PROCESO)
        self.assertEqual(
            self.orden.estado, EstadoOrdenProduccion.EN_PRODUCCION
        )

    def test_secuencia_completa(self):
        """Terminar el paso 1 habilita iniciar el paso 2."""
        services.iniciar_paso(self.paso_1, usuario=self.operario_l1)
        services.terminar_paso(self.paso_1, usuario=self.operario_l1)
        paso_2 = services.iniciar_paso(self.paso_2, usuario=self.operario_l2)

        self.assertEqual(paso_2.estado, EstadoPasoProduccion.EN_PROCESO)
        self.assertIsNotNone(paso_2.iniciado_en)

    def test_terminar_paso_pendiente_falla(self):
        """Solo un paso EN_PROCESO se puede terminar."""
        with self.assertRaises(ValueError):
            services.terminar_paso(self.paso_1, usuario=self.operario_l1)

    def test_local_ajeno_deniega(self):
        """Un operario de L01 no inicia ni cierra pasos de L02."""
        with self.assertRaises(PermissionDenied):
            services.iniciar_paso(self.paso_2, usuario=self.operario_l1)
        with self.assertRaises(PermissionDenied):
            services.terminar_paso(self.paso_2, usuario=self.operario_l1)
        with self.assertRaises(PermissionDenied):
            services.asignar_trabajador(
                self.paso_2,
                trabajador=self.trabajador,
                usuario=self.operario_l1,
            )

    def test_asignar_trabajador(self):
        """Asigna un trabajador activo y rechaza uno inactivo."""
        paso = services.asignar_trabajador(
            self.paso_1,
            trabajador=self.trabajador,
            usuario=self.operario_l1,
        )

        self.assertEqual(paso.trabajador, self.trabajador)

        Trabajador.objects.filter(pk=self.trabajador.pk).update(activo=False)
        inactivo = Trabajador.objects.get(pk=self.trabajador.pk)
        with self.assertRaises(ValueError):
            services.asignar_trabajador(
                paso, trabajador=inactivo, usuario=self.operario_l1
            )

    def test_actualizar_paso_no_terminado(self):
        """Actualiza tipo y descripción; bloquea pasos TERMINADO."""
        paso = actualizar_paso(
            self.paso_1,
            datos={"tipo": TipoPaso.CORTE, "descripcion_tarea": " corte "},
            usuario=self.operario_l1,
        )

        self.assertEqual(paso.tipo, TipoPaso.CORTE)
        self.assertEqual(paso.descripcion_tarea, "corte")

        self.paso_2.estado = EstadoPasoProduccion.TERMINADO
        self.paso_2.terminado_en = timezone.now()
        self.paso_2.save(update_fields=["estado", "terminado_en"])
        with self.assertRaises(ValueError):
            actualizar_paso(
                self.paso_2,
                datos={"tipo": TipoPaso.PLANCHADO},
                usuario=self.operario_l2,
            )


class ListarPasosTest(ProduccionFixturesMixin, TestCase):
    """Alcance multi-local y filtros de ``listar_pasos``."""

    def test_alcance_y_filtros(self):
        """Cada operario ve solo los pasos de su local."""
        orden = self.orden_manual()
        self.crear_paso(orden, 1, local=self.local_l1)
        self.crear_paso(orden, 2, local=self.local_l2)
        self.crear_paso(
            orden,
            3,
            local=self.local_l1,
            estado=EstadoPasoProduccion.EN_PROCESO,
        )

        self.assertEqual(services.listar_pasos(self.operario_l1).count(), 2)
        self.assertEqual(services.listar_pasos(self.operario_l2).count(), 1)
        self.assertEqual(services.listar_pasos(self.admin).count(), 3)
        self.assertEqual(
            services.listar_pasos(
                self.operario_l1,
                estado=EstadoPasoProduccion.EN_PROCESO,
            ).count(),
            1,
        )
        with self.assertRaises(PermissionDenied):
            services.listar_pasos(self.operario_l1, local=self.local_l2)


@override_settings(ROOT_URLCONF=__name__)
class PasoAPITest(ProduccionFixturesMixin, APITestCase):
    """Endpoints ``/api/v1/production/pasos/``."""

    url = "/api/v1/production/pasos/"

    def setUp(self):
        """Orden sin pasos y autenticación de operario de L01."""
        super().setUp()
        self.orden = self.orden_manual()
        self.client.force_authenticate(self.operario_l1)

    def datos(self, **overrides):
        """Cuerpo válido para agregar un paso."""
        datos = {
            "orden_produccion": self.orden.pk,
            "orden_paso": 1,
            "tipo": TipoPaso.IMPRESION,
            "local": self.local_l1.pk,
            "trabajador": self.trabajador.pk,
        }
        datos.update(overrides)
        return datos

    def test_flujo_por_api(self):
        """Crea, lista, inicia, termina y asigna un paso."""
        creada = self.client.post(self.url, self.datos())
        paso_id = creada.data["id"]
        listado = self.client.get(
            f"{self.url}?orden_produccion={self.orden.pk}"
        )
        detalle = self.client.get(f"{self.url}{paso_id}/")
        iniciada = self.client.post(f"{self.url}{paso_id}/iniciar/")
        terminada = self.client.post(f"{self.url}{paso_id}/terminar/")
        asignada = self.client.post(
            f"{self.url}{paso_id}/asignar/",
            {"trabajador": self.trabajador.pk},
        )

        self.assertEqual(creada.status_code, 201)
        self.assertEqual(listado.data["count"], 1)
        self.assertEqual(detalle.status_code, 200)
        self.assertEqual(iniciada.data["estado"], EstadoPasoProduccion.EN_PROCESO)
        self.assertEqual(terminada.data["estado"], EstadoPasoProduccion.TERMINADO)
        self.assertEqual(asignada.data["trabajador"], self.trabajador.pk)

    def test_actualizar_por_api(self):
        """PATCH cambia tipo y descripción de un paso pendiente."""
        paso = self.crear_paso(self.orden, 1)

        respuesta = self.client.patch(
            f"{self.url}{paso.pk}/",
            {"tipo": TipoPaso.CORTE, "descripcion_tarea": "corte"},
        )

        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data["tipo"], TipoPaso.CORTE)

    def test_duplicado_y_local_ajeno(self):
        """Posición duplicada y local ajeno responden 400/403."""
        self.crear_paso(self.orden, 1)

        duplicado = self.client.post(self.url, self.datos())
        ajeno = self.client.post(
            self.url, self.datos(orden_paso=2, local=self.local_l2.pk)
        )

        self.assertEqual(duplicado.status_code, 400)
        self.assertEqual(ajeno.status_code, 403)

    def test_secuencia_invalida_por_api(self):
        """Iniciar el paso 2 antes de terminar el 1 responde 400."""
        self.crear_paso(self.orden, 1)
        paso_2 = self.crear_paso(self.orden, 2, local=self.local_l1)

        respuesta = self.client.post(f"{self.url}{paso_2.pk}/iniciar/")

        self.assertEqual(respuesta.status_code, 400)

    def test_vendedor_solo_consulta(self):
        """El vendedor lista pasos pero no los crea."""
        self.client.force_authenticate(self.vendedor_l1)

        self.assertEqual(self.client.get(self.url).status_code, 200)
        self.assertEqual(self.client.post(self.url, self.datos()).status_code, 403)

    def test_paso_no_se_borra_ni_reemplaza(self):
        """PUT y DELETE no están permitidos."""
        paso = self.crear_paso(self.orden, 1)
        detalle = f"{self.url}{paso.pk}/"

        self.assertEqual(self.client.put(detalle, self.datos()).status_code, 405)
        self.assertEqual(self.client.delete(detalle).status_code, 405)
