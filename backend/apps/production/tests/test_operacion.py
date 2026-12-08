"""Pruebas de operaciones de máquina y horas operativas (RF-33)."""

from decimal import Decimal

from django.core.exceptions import PermissionDenied
from django.test import TestCase, override_settings
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework.test import APITestCase

from backend.apps.catalog.models import Producto, VarianteProducto
from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario
from backend.apps.hr.choices import CargoTrabajador
from backend.apps.hr.models import Trabajador
from backend.apps.production import services
from backend.apps.production.choices import (
    EstadoMaquina,
    EstadoPasoProduccion,
    ResultadoOperacion,
    TipoMaquina,
    TipoPaso,
)
from backend.apps.production.models import (
    Maquina,
    OperacionMaquina,
    OrdenProduccion,
    PasoProduccion,
)
from backend.apps.production.views_operacion import OperacionMaquinaViewSet

router = DefaultRouter()
router.register(r"operaciones", OperacionMaquinaViewSet, basename="test-operacion")

urlpatterns = [
    path("api/v1/production/", include(router.urls)),
]


class OperacionFixturesMixin:
    """Escenario: orden con dos pasos en L01 y uno en L02, máquinas y operador."""

    @classmethod
    def setUpTestData(cls):
        """Datos inmutables para todas las pruebas."""
        cls.local_l1 = Local.objects.create(codigo="L01", nombre="Local 1")
        cls.local_l2 = Local.objects.create(codigo="L02", nombre="Local 2")
        cls.admin = Usuario.objects.create_superuser(
            nombre_usuario="admin_operaciones",
            correo="admin.operaciones@dll.test",
            password="x",
        )
        cls.operario_l1 = Usuario.objects.create_user(
            nombre_usuario="operario_operaciones_l1",
            correo="operario.operaciones@dll.test",
            password="x",
            rol=RolUsuario.OPERARIO,
            local=cls.local_l1,
        )
        cls.vendedor_l1 = Usuario.objects.create_user(
            nombre_usuario="vendedor_operaciones_l1",
            correo="vendedor.operaciones@dll.test",
            password="x",
            rol=RolUsuario.VENDEDOR,
            local=cls.local_l1,
        )
        cls.operador = Trabajador.objects.create(
            nombre_completo="Juan Impresor", cargo=CargoTrabajador.IMPRESOR
        )
        producto = Producto.objects.create(codigo="P-FRA", nombre="Franela")
        variante = VarianteProducto.objects.create(producto=producto, sku="FRA-M")
        cls.orden = OrdenProduccion.objects.create(
            codigo="OP-0001",
            variante=variante,
            cantidad=Decimal("10"),
            local_origen=cls.local_l1,
        )
        cls.otra_orden = OrdenProduccion.objects.create(
            codigo="OP-0002",
            variante=variante,
            cantidad=Decimal("5"),
            local_origen=cls.local_l1,
        )
        cls.paso_impresion = PasoProduccion.objects.create(
            orden_produccion=cls.orden,
            orden_paso=1,
            tipo=TipoPaso.IMPRESION,
            local=cls.local_l1,
            estado=EstadoPasoProduccion.EN_PROCESO,
        )
        cls.paso_planchado = PasoProduccion.objects.create(
            orden_produccion=cls.orden,
            orden_paso=2,
            tipo=TipoPaso.PLANCHADO,
            local=cls.local_l1,
            estado=EstadoPasoProduccion.EN_PROCESO,
        )
        cls.paso_l2 = PasoProduccion.objects.create(
            orden_produccion=cls.orden,
            orden_paso=3,
            tipo=TipoPaso.CONFECCION,
            local=cls.local_l2,
            estado=EstadoPasoProduccion.EN_PROCESO,
        )
        cls.paso_pendiente = PasoProduccion.objects.create(
            orden_produccion=cls.otra_orden,
            orden_paso=1,
            local=cls.local_l1,
        )
        cls.ploter = Maquina.objects.create(
            codigo="MQ-001",
            nombre="Plóter",
            local=cls.local_l1,
            tipo=TipoMaquina.IMPRESORA,
        )
        cls.plancha = Maquina.objects.create(
            codigo="MQ-002",
            nombre="Plancha",
            local=cls.local_l1,
            tipo=TipoMaquina.PLANCHA,
        )
        cls.maquina_l2 = Maquina.objects.create(
            codigo="MQ-003", nombre="Remalladora", local=cls.local_l2
        )

    def registrar(self, paso=None, maquina=None, minutos="30", **extra):
        """Registra una operación con valores por defecto válidos."""
        return services.registrar_operacion(
            paso or self.paso_impresion,
            maquina=maquina or self.ploter,
            operador_trabajador=self.operador,
            duracion_minutos=minutos,
            usuario=extra.pop("usuario", self.operario_l1),
            **extra,
        )


class RegistrarOperacionTest(OperacionFixturesMixin, TestCase):
    """Validaciones y acumulación de ``registrar_operacion``."""

    def test_registra_y_suma_horas(self):
        """90 minutos suman 1.50 horas operativas a la máquina."""
        operacion = self.registrar(minutos="90", nota="  tiraje 1 ")

        self.ploter.refresh_from_db()
        self.assertEqual(operacion.resultado, ResultadoOperacion.COMPLETADO)
        self.assertEqual(operacion.nota, "tiraje 1")
        self.assertEqual(self.ploter.horas_operativas, Decimal("1.50"))

    def test_acumulacion_exacta_tras_varias_operaciones(self):
        """30 + 45 + 15 + 120 minutos = 3.50 horas."""
        for minutos in ("30", "45", "15", "120"):
            self.registrar(minutos=minutos)

        self.ploter.refresh_from_db()
        self.assertEqual(self.ploter.horas_operativas, Decimal("3.50"))
        self.assertEqual(
            OperacionMaquina.objects.filter(maquina=self.ploter).count(), 4
        )

    def test_redondeo_por_operacion_frente_al_total_de_la_orden(self):
        """Cada operación suma horas redondeadas a 2 decimales a la máquina.

        3 x 20 min suman 0.33 x 3 = 0.99 h en ``horas_operativas``, mientras
        ``total_horas_orden`` suma los minutos y redondea una vez (1.00 h).
        """
        for _ in range(3):
            self.registrar(minutos="20")

        self.ploter.refresh_from_db()
        self.assertEqual(self.ploter.horas_operativas, Decimal("0.99"))
        self.assertEqual(services.total_horas_orden(self.orden), Decimal("1.00"))

    def test_paso_no_en_proceso(self):
        """Un paso PENDIENTE no admite operaciones."""
        with self.assertRaises(ValueError):
            self.registrar(paso=self.paso_pendiente)

    def test_maquina_no_operativa(self):
        """Una máquina en mantenimiento no registra operaciones."""
        services.cambiar_estado_maquina(
            self.ploter, estado=EstadoMaquina.MANTENIMIENTO, usuario=self.admin
        )

        with self.assertRaises(ValueError):
            self.registrar()
        self.assertFalse(OperacionMaquina.objects.exists())

    def test_maquina_de_otro_local(self):
        """Máquina y paso deben estar en el mismo local."""
        with self.assertRaises(ValueError):
            self.registrar(maquina=self.maquina_l2, usuario=self.admin)

    def test_paso_de_local_ajeno_deniega(self):
        """El operario de L01 no registra en un paso de L02."""
        with self.assertRaises(PermissionDenied):
            self.registrar(paso=self.paso_l2, maquina=self.maquina_l2)

    def test_datos_invalidos(self):
        """Rechaza duración negativa, resultado desconocido y operador inactivo."""
        with self.assertRaises(ValueError):
            self.registrar(minutos="-5")
        with self.assertRaises(ValueError):
            self.registrar(resultado="PERFECTO")
        Trabajador.objects.filter(pk=self.operador.pk).update(activo=False)
        self.operador.refresh_from_db()
        with self.assertRaises(ValueError):
            self.registrar()
        self.ploter.refresh_from_db()
        self.assertEqual(self.ploter.horas_operativas, 0)


class ConsultaOperacionesTest(OperacionFixturesMixin, TestCase):
    """``listar_operaciones`` y ``total_horas_orden``."""

    def test_total_horas_orden_suma_pasos_y_excluye_inactivas(self):
        """Suma operaciones de varios pasos; ignora operaciones y pasos inactivos."""
        self.registrar(minutos="60")
        self.registrar(paso=self.paso_planchado, maquina=self.plancha, minutos="30")
        self.registrar(
            paso=self.paso_l2, maquina=self.maquina_l2, minutos="45", usuario=self.admin
        )
        anulada = self.registrar(minutos="600")
        anulada.activo = False
        anulada.save(update_fields=["activo"])

        self.assertEqual(services.total_horas_orden(self.orden), Decimal("2.25"))

        PasoProduccion.objects.filter(pk=self.paso_l2.pk).update(activo=False)
        self.assertEqual(services.total_horas_orden(self.orden), Decimal("1.50"))

    def test_total_horas_orden_sin_operaciones(self):
        """Una orden sin operaciones devuelve 0.00."""
        self.assertEqual(services.total_horas_orden(self.otra_orden), Decimal("0.00"))

    def test_listar_alcance_y_filtros(self):
        """Filtra por local operable, máquina, orden y resultado."""
        self.registrar(minutos="10")
        self.registrar(
            paso=self.paso_planchado,
            maquina=self.plancha,
            minutos="20",
            resultado=ResultadoOperacion.DEFECTUOSO,
        )
        self.registrar(
            paso=self.paso_l2, maquina=self.maquina_l2, minutos="5", usuario=self.admin
        )

        self.assertEqual(services.listar_operaciones(self.operario_l1).count(), 2)
        self.assertEqual(services.listar_operaciones(self.admin).count(), 3)
        self.assertEqual(
            services.listar_operaciones(self.admin, maquina=self.plancha.pk).count(), 1
        )
        self.assertEqual(
            services.listar_operaciones(
                self.admin, orden_produccion=str(self.orden.pk)
            ).count(),
            3,
        )
        self.assertEqual(
            services.listar_operaciones(
                self.admin, resultado=ResultadoOperacion.DEFECTUOSO
            ).count(),
            1,
        )
        with self.assertRaises(ValueError):
            services.listar_operaciones(self.admin, paso="abc")


@override_settings(ROOT_URLCONF=__name__)
class OperacionAPITest(OperacionFixturesMixin, APITestCase):
    """Endpoints ``/api/v1/production/operaciones/``."""

    url = "/api/v1/production/operaciones/"

    def datos(self, **overrides):
        """Cuerpo válido para registrar una operación."""
        datos = {
            "paso": self.paso_impresion.pk,
            "maquina": self.ploter.pk,
            "operador_trabajador": self.operador.pk,
            "duracion_minutos": "45",
        }
        datos.update(overrides)
        return datos

    def test_registrar_y_consultar_por_api(self):
        """El operario registra, lista y ve el detalle de la operación."""
        self.client.force_authenticate(self.operario_l1)

        creada = self.client.post(self.url, self.datos())
        listado = self.client.get(f"{self.url}?orden_produccion={self.orden.pk}")
        detalle = self.client.get(f"{self.url}{creada.data['id']}/")

        self.assertEqual(creada.status_code, 201)
        self.assertEqual(creada.data["orden_produccion"], self.orden.pk)
        self.assertEqual(listado.data["count"], 1)
        self.assertEqual(detalle.status_code, 200)
        self.ploter.refresh_from_db()
        self.assertEqual(self.ploter.horas_operativas, Decimal("0.75"))

    def test_registrar_invalido_por_api(self):
        """Paso no en proceso y duración negativa responden 400."""
        self.client.force_authenticate(self.operario_l1)

        pendiente = self.client.post(self.url, self.datos(paso=self.paso_pendiente.pk))
        negativa = self.client.post(self.url, self.datos(duracion_minutos="-1"))

        self.assertEqual(pendiente.status_code, 400)
        self.assertEqual(negativa.status_code, 400)

    def test_vendedor_sin_permiso(self):
        """El vendedor no registra ni consulta operaciones."""
        self.client.force_authenticate(self.vendedor_l1)

        self.assertEqual(self.client.post(self.url, self.datos()).status_code, 403)
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_operaciones_no_se_editan_ni_borran(self):
        """Las operaciones son historial: PATCH y DELETE no existen."""
        self.client.force_authenticate(self.admin)
        operacion = self.registrar(usuario=self.admin)
        detalle = f"{self.url}{operacion.pk}/"

        self.assertEqual(self.client.patch(detalle, {"nota": "x"}).status_code, 405)
        self.assertEqual(self.client.delete(detalle).status_code, 405)
