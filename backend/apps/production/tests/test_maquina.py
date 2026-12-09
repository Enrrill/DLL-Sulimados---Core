"""Pruebas del parque de máquinas (RF-33)."""

from django.core.exceptions import PermissionDenied
from django.test import TestCase, override_settings
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework.test import APITestCase

from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario
from backend.apps.production import services
from backend.apps.production.choices import EstadoMaquina, TipoMaquina
from backend.apps.production.models import Maquina
from backend.apps.production.views_maquina import MaquinaViewSet

router = DefaultRouter()
router.register(r"maquinas", MaquinaViewSet, basename="test-maquina")

urlpatterns = [
    path("api/v1/production/", include(router.urls)),
]


class MaquinaFixturesMixin:
    """Escenario compartido: dos locales, usuarios por rol y máquinas."""

    @classmethod
    def setUpTestData(cls):
        """Datos inmutables para todas las pruebas."""
        cls.local_l1 = Local.objects.create(codigo="L01", nombre="Local 1")
        cls.local_l2 = Local.objects.create(codigo="L02", nombre="Local 2")
        cls.admin = Usuario.objects.create_superuser(
            nombre_usuario="admin_maquinas",
            correo="admin.maquinas@dll.test",
            password="x",
        )
        cls.gerente_l1 = Usuario.objects.create_user(
            nombre_usuario="gerente_maquinas_l1",
            correo="gerente.maquinas@dll.test",
            password="x",
            rol=RolUsuario.GERENTE,
            local=cls.local_l1,
        )
        cls.operario_l1 = Usuario.objects.create_user(
            nombre_usuario="operario_maquinas_l1",
            correo="operario.maquinas@dll.test",
            password="x",
            rol=RolUsuario.OPERARIO,
            local=cls.local_l1,
        )
        cls.vendedor_l1 = Usuario.objects.create_user(
            nombre_usuario="vendedor_maquinas_l1",
            correo="vendedor.maquinas@dll.test",
            password="x",
            rol=RolUsuario.VENDEDOR,
            local=cls.local_l1,
        )
        cls.ploter_l1 = Maquina.objects.create(
            codigo="MQ-001",
            nombre="Plóter Mimaki",
            local=cls.local_l1,
            tipo=TipoMaquina.IMPRESORA,
        )
        cls.plancha_l2 = Maquina.objects.create(
            codigo="MQ-002",
            nombre="Plancha 40x60",
            local=cls.local_l2,
            tipo=TipoMaquina.PLANCHA,
        )


class MaquinaServiceTest(MaquinaFixturesMixin, TestCase):
    """Reglas de negocio de ``services/maquina.py``."""

    def test_listar_respeta_alcance_multi_local(self):
        """Un usuario de L01 solo ve sus máquinas; el admin ve todas."""
        codigos_gerente = {m.codigo for m in services.listar_maquinas(self.gerente_l1)}
        codigos_admin = {m.codigo for m in services.listar_maquinas(self.admin)}

        self.assertEqual(codigos_gerente, {"MQ-001"})
        self.assertEqual(codigos_admin, {"MQ-001", "MQ-002"})

    def test_admin_sin_bandera_global_ve_todos_los_locales(self):
        """El rol administrador implica alcance global aunque es_global sea False."""
        admin_no_global = Usuario.objects.create_user(
            nombre_usuario="admin_no_global_maquinas",
            correo="admin.no.global.maquinas@dll.test",
            password="x",
            rol=RolUsuario.ADMINISTRADOR,
            es_global=False,
            local=self.local_l1,
        )

        codigos = {m.codigo for m in services.listar_maquinas(admin_no_global)}

        self.assertEqual(codigos, {"MQ-001", "MQ-002"})

    def test_listar_filtra_por_local_ajeno_deniega(self):
        """Filtrar por un local no operable lanza PermissionDenied."""
        with self.assertRaises(PermissionDenied):
            list(services.listar_maquinas(self.gerente_l1, local=self.local_l2))

    def test_listar_filtros_y_busqueda(self):
        """Filtra por tipo, estado y búsqueda por código o nombre."""
        por_tipo = services.listar_maquinas(self.admin, tipo=TipoMaquina.PLANCHA)
        por_busqueda = services.listar_maquinas(self.admin, search="mimaki")

        self.assertEqual([m.codigo for m in por_tipo], ["MQ-002"])
        self.assertEqual([m.codigo for m in por_busqueda], ["MQ-001"])
        with self.assertRaises(ValueError):
            services.listar_maquinas(self.admin, estado="ROTA")

    def test_crear_maquina_en_local_propio(self):
        """Crea la máquina con horas en cero y datos normalizados."""
        maquina = services.crear_maquina(
            self.gerente_l1,
            codigo="  MQ-010 ",
            nombre="Cortadora láser",
            local=self.local_l1,
            tipo=TipoMaquina.CORTADORA,
        )

        self.assertEqual(maquina.codigo, "MQ-010")
        self.assertEqual(maquina.estado, EstadoMaquina.OPERATIVA)
        self.assertEqual(maquina.horas_operativas, 0)

    def test_crear_maquina_en_local_ajeno_deniega(self):
        """No se registran máquinas en locales no operables."""
        with self.assertRaises(PermissionDenied):
            services.crear_maquina(
                self.gerente_l1,
                codigo="MQ-011",
                nombre="Plancha",
                local=self.local_l2,
            )

    def test_crear_maquina_codigo_repetido(self):
        """El código es único incluso frente a máquinas dadas de baja."""
        services.desactivar_maquina(self.ploter_l1, usuario=self.admin)

        with self.assertRaises(ValueError):
            services.crear_maquina(
                self.admin, codigo="MQ-001", nombre="Otra", local=self.local_l1
            )

    def test_actualizar_maquina(self):
        """Actualiza nombre y tipo; rechaza campos no editables."""
        maquina = services.actualizar_maquina(
            self.ploter_l1,
            datos={"nombre": "Plóter Epson", "tipo": TipoMaquina.OTRO},
            usuario=self.gerente_l1,
        )

        self.assertEqual(maquina.nombre, "Plóter Epson")
        with self.assertRaises(ValueError):
            services.actualizar_maquina(
                self.ploter_l1,
                datos={"horas_operativas": 99},
                usuario=self.gerente_l1,
            )

    def test_trasladar_a_local_ajeno_deniega(self):
        """Un usuario local no puede mover la máquina a otro local."""
        with self.assertRaises(PermissionDenied):
            services.actualizar_maquina(
                self.ploter_l1,
                datos={"local": self.local_l2},
                usuario=self.gerente_l1,
            )

    def test_transicion_de_estados(self):
        """Recorre OPERATIVA -> MANTENIMIENTO -> INACTIVA -> OPERATIVA."""
        for estado in (
            EstadoMaquina.MANTENIMIENTO,
            EstadoMaquina.INACTIVA,
            EstadoMaquina.OPERATIVA,
        ):
            maquina = services.cambiar_estado_maquina(
                self.ploter_l1, estado=estado, usuario=self.gerente_l1
            )
            self.assertEqual(maquina.estado, estado)

        maquina.refresh_from_db()
        self.assertEqual(maquina.estado, EstadoMaquina.OPERATIVA)

    def test_cambiar_estado_invalido_o_igual(self):
        """Rechaza estados desconocidos y cambios al mismo estado."""
        with self.assertRaises(ValueError):
            services.cambiar_estado_maquina(
                self.ploter_l1, estado="ROTA", usuario=self.gerente_l1
            )
        with self.assertRaises(ValueError):
            services.cambiar_estado_maquina(
                self.ploter_l1,
                estado=EstadoMaquina.OPERATIVA,
                usuario=self.gerente_l1,
            )

    def test_desactivar_maquina_es_baja_logica(self):
        """La baja conserva el registro y lo oculta de listados y detalle."""
        services.desactivar_maquina(self.ploter_l1, usuario=self.gerente_l1)

        self.assertTrue(Maquina.objects.filter(pk=self.ploter_l1.pk).exists())
        self.assertFalse(services.listar_maquinas(self.gerente_l1).exists())
        with self.assertRaises(Maquina.DoesNotExist):
            services.obtener_maquina(self.gerente_l1, self.ploter_l1.pk)
        with self.assertRaises(ValueError):
            services.desactivar_maquina(self.ploter_l1, usuario=self.gerente_l1)

    def test_obtener_maquina_de_local_ajeno_deniega(self):
        """El detalle valida el alcance multi-local."""
        with self.assertRaises(PermissionDenied):
            services.obtener_maquina(self.gerente_l1, self.plancha_l2.pk)


@override_settings(ROOT_URLCONF=__name__)
class MaquinaAPITest(MaquinaFixturesMixin, APITestCase):
    """Endpoints ``/api/v1/production/maquinas/``."""

    url = "/api/v1/production/maquinas/"

    def test_listar_por_api_con_alcance(self):
        """El operario ve solo las máquinas de su local."""
        self.client.force_authenticate(self.operario_l1)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["codigo"], "MQ-001")

    def test_vendedor_no_ve_maquinas(self):
        """El rol vendedor no tiene ``production.maquina.ver``."""
        self.client.force_authenticate(self.vendedor_l1)

        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_crear_por_api(self):
        """El gerente crea; el operario no administra máquinas."""
        datos = {"codigo": "MQ-020", "nombre": "Plancha", "local": self.local_l1.pk}

        self.client.force_authenticate(self.operario_l1)
        self.assertEqual(self.client.post(self.url, datos).status_code, 403)

        self.client.force_authenticate(self.gerente_l1)
        response = self.client.post(self.url, datos)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["tipo"], TipoMaquina.OTRO)

        repetida = self.client.post(self.url, datos)
        self.assertEqual(repetida.status_code, 400)

    def test_detalle_de_local_ajeno_responde_404(self):
        """Una máquina fuera del alcance no se expone."""
        self.client.force_authenticate(self.gerente_l1)

        response = self.client.get(f"{self.url}{self.plancha_l2.pk}/")

        self.assertEqual(response.status_code, 404)

    def test_patch_y_estado_por_api(self):
        """Edita la máquina y cambia su estado por la acción ``estado``."""
        self.client.force_authenticate(self.gerente_l1)
        detalle = f"{self.url}{self.ploter_l1.pk}/"

        editar = self.client.patch(detalle, {"nombre": "Plóter Roland"})
        estado = self.client.patch(
            f"{detalle}estado/", {"estado": EstadoMaquina.MANTENIMIENTO}
        )
        invalido = self.client.patch(f"{detalle}estado/", {"estado": "ROTA"})

        self.assertEqual(editar.status_code, 200)
        self.assertEqual(editar.data["nombre"], "Plóter Roland")
        self.assertEqual(estado.status_code, 200)
        self.assertEqual(estado.data["estado"], EstadoMaquina.MANTENIMIENTO)
        self.assertEqual(invalido.status_code, 400)

    def test_delete_hace_baja_logica(self):
        """``DELETE`` responde 204 y deja ``activo=False``."""
        self.client.force_authenticate(self.gerente_l1)

        response = self.client.delete(f"{self.url}{self.ploter_l1.pk}/")

        self.assertEqual(response.status_code, 204)
        self.ploter_l1.refresh_from_db()
        self.assertFalse(self.ploter_l1.activo)
