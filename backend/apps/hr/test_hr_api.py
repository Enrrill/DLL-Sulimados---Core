"""Pruebas de la API de recursos humanos (RF-48)."""

from rest_framework.test import APITestCase

from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario
from backend.apps.hr.choices import CargoTrabajador
from backend.apps.hr.models import Trabajador, TrabajadorLocal


class RecursosHumanosApiTest(APITestCase):
    """Cubre alcance por local, CRUD y asignaciones multi-local."""

    trabajadores_url = "/api/v1/hr/trabajadores/"
    asignaciones_url = "/api/v1/hr/trabajador-locales/"

    @classmethod
    def setUpTestData(cls):
        cls.local_1 = Local.objects.create(codigo="L01", nombre="Principal")
        cls.local_2 = Local.objects.create(codigo="L02", nombre="Secundario")
        cls.admin = Usuario.objects.create_user(
            nombre_usuario="admin",
            correo="admin@example.com",
            password="Admin-Clave-123",
            rol=RolUsuario.ADMINISTRADOR,
            es_global=True,
        )
        cls.gerente_1 = Usuario.objects.create_user(
            nombre_usuario="gerente1",
            correo="gerente1@example.com",
            password="Gerente1-Clave-123",
            rol=RolUsuario.GERENTE,
            local=cls.local_1,
        )
        cls.gerente_2 = Usuario.objects.create_user(
            nombre_usuario="gerente2",
            correo="gerente2@example.com",
            password="Gerente2-Clave-123",
            rol=RolUsuario.GERENTE,
            local=cls.local_2,
        )
        cls.operario = Usuario.objects.create_user(
            nombre_usuario="operario",
            correo="operario@example.com",
            password="Operario-Clave-123",
            rol=RolUsuario.OPERARIO,
            local=cls.local_1,
        )
        cls.usuario_vinculado = Usuario.objects.create_user(
            nombre_usuario="vinculado",
            correo="vinculado@example.com",
            password="Vinculado-Clave-123",
            rol=RolUsuario.VENDEDOR,
            local=cls.local_1,
        )
        cls.trabajador_1 = Trabajador.objects.create(
            nombre_completo="Trabajador Uno",
            cargo=CargoTrabajador.VENDEDOR,
        )
        cls.trabajador_2 = Trabajador.objects.create(
            nombre_completo="Trabajador Dos",
            cargo=CargoTrabajador.IMPRESOR,
        )
        cls.trabajador_multi = Trabajador.objects.create(
            nombre_completo="Trabajador Multi",
            cargo=CargoTrabajador.DISENADOR,
        )
        cls.trabajador_libre = Trabajador.objects.create(
            nombre_completo="Trabajador Libre",
            cargo=CargoTrabajador.CONFECCIONADOR,
        )
        cls.trabajador_vinculado = Trabajador.objects.create(
            nombre_completo="Trabajador Vinculado",
            cargo=CargoTrabajador.PLANCHADOR,
            usuario=cls.usuario_vinculado,
        )
        cls.asignacion_1 = TrabajadorLocal.objects.create(
            trabajador=cls.trabajador_1,
            local=cls.local_1,
            es_principal=True,
        )
        cls.asignacion_2 = TrabajadorLocal.objects.create(
            trabajador=cls.trabajador_2,
            local=cls.local_2,
            es_principal=True,
        )
        cls.asignacion_multi_1 = TrabajadorLocal.objects.create(
            trabajador=cls.trabajador_multi,
            local=cls.local_1,
            es_principal=True,
        )
        cls.asignacion_multi_2 = TrabajadorLocal.objects.create(
            trabajador=cls.trabajador_multi,
            local=cls.local_2,
            es_principal=False,
        )

    def test_admin_lista_todos_los_trabajadores(self):
        """El administrador global ve todos los trabajadores."""
        self.client.force_authenticate(self.admin)

        response = self.client.get(self.trabajadores_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 5)

    def test_gerente_solo_ve_trabajadores_de_su_local(self):
        """El gerente ve solo trabajadores asignados a su local."""
        self.client.force_authenticate(self.gerente_1)

        response = self.client.get(self.trabajadores_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 2)
        ids = [fila["id"] for fila in response.data["results"]]
        self.assertIn(self.trabajador_1.pk, ids)
        self.assertIn(self.trabajador_multi.pk, ids)
        self.assertNotIn(self.trabajador_2.pk, ids)

    def test_operario_no_puede_acceder_a_rrhh(self):
        """Los roles operativos no acceden al modulo RRHH."""
        self.client.force_authenticate(self.operario)

        response = self.client.get(self.trabajadores_url)

        self.assertEqual(response.status_code, 403)

    def test_admin_crea_trabajador_sin_asignacion(self):
        """El alta administrativa no asigna local automaticamente."""
        self.client.force_authenticate(self.admin)

        response = self.client.post(
            self.trabajadores_url,
            {
                "nombre_completo": "Nuevo Trabajador",
                "cargo": CargoTrabajador.VENDEDOR,
                "telefono": "555-1111",
                "correo": "nuevo@example.com",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["asignaciones"], [])
        self.assertTrue(
            Trabajador.objects.get(nombre_completo="Nuevo Trabajador").activo
        )

    def test_gerente_crea_trabajador_y_lo_asigna_a_su_local(self):
        """El alta de un gerente crea la asignacion principal en su local."""
        self.client.force_authenticate(self.gerente_1)

        response = self.client.post(
            self.trabajadores_url,
            {
                "nombre_completo": "Nuevo del Gerente",
                "cargo": CargoTrabajador.VENDEDOR,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(response.data["asignaciones"]), 1)
        asignacion = response.data["asignaciones"][0]
        self.assertEqual(asignacion["local"], self.local_1.pk)
        self.assertTrue(asignacion["es_principal"])

    def test_gerente_no_edita_trabajador_de_otro_local(self):
        """El alcance del gerente impide editar trabajadores ajenos."""
        self.client.force_authenticate(self.gerente_1)

        response = self.client.patch(
            f"{self.trabajadores_url}{self.trabajador_2.pk}/",
            {"telefono": "555-9999"},
            format="json",
        )

        self.assertEqual(response.status_code, 404)

    def test_no_repite_usuario_vinculado(self):
        """Un usuario del sistema no puede vincularse a dos trabajadores."""
        self.client.force_authenticate(self.admin)

        response = self.client.post(
            self.trabajadores_url,
            {
                "nombre_completo": "Duplicado Vinculado",
                "cargo": CargoTrabajador.VENDEDOR,
                "usuario": self.usuario_vinculado.pk,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("usuario", response.data)

    def test_baja_y_reactivacion_de_trabajador(self):
        """La baja es logica y permite reactivar el trabajador."""
        self.client.force_authenticate(self.admin)

        response = self.client.delete(
            f"{self.trabajadores_url}{self.trabajador_1.pk}/"
        )
        self.assertEqual(response.status_code, 204)
        self.trabajador_1.refresh_from_db()
        self.assertFalse(self.trabajador_1.activo)

        response = self.client.post(
            f"{self.trabajadores_url}{self.trabajador_1.pk}/activar/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.trabajador_1.refresh_from_db()
        self.assertTrue(self.trabajador_1.activo)

    def test_crear_asignaciones_y_marcar_principal(self):
        """Solo una asignacion activa queda como principal."""
        self.client.force_authenticate(self.admin)

        response = self.client.post(
            self.asignaciones_url,
            {
                "trabajador": self.trabajador_libre.pk,
                "local": self.local_2.pk,
                "es_principal": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        asignacion_2 = TrabajadorLocal.objects.get(pk=response.data["id"])

        response = self.client.post(
            self.asignaciones_url,
            {
                "trabajador": self.trabajador_libre.pk,
                "local": self.local_1.pk,
                "es_principal": False,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        asignacion_1 = TrabajadorLocal.objects.get(pk=response.data["id"])

        response = self.client.post(
            f"{self.asignaciones_url}{asignacion_1.pk}/marcar-principal/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        asignacion_1.refresh_from_db()
        asignacion_2.refresh_from_db()
        self.assertTrue(asignacion_1.es_principal)
        self.assertFalse(asignacion_2.es_principal)
        self.assertEqual(
            TrabajadorLocal.objects.filter(
                trabajador=self.trabajador_libre,
                activo=True,
                es_principal=True,
            ).count(),
            1,
        )

    def test_gerente_no_asigna_a_otro_local(self):
        """El gerente solo puede crear asignaciones en su propio local."""
        self.client.force_authenticate(self.gerente_1)

        response = self.client.post(
            self.asignaciones_url,
            {
                "trabajador": self.trabajador_2.pk,
                "local": self.local_2.pk,
                "es_principal": False,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("local", response.data)

    def test_gerente_asigna_trabajador_a_su_local(self):
        """El gerente puede sumar un trabajador a su local."""
        self.client.force_authenticate(self.gerente_1)

        response = self.client.post(
            self.asignaciones_url,
            {
                "trabajador": self.trabajador_2.pk,
                "local": self.local_1.pk,
                "es_principal": False,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        asignacion = TrabajadorLocal.objects.get(pk=response.data["id"])
        self.assertEqual(asignacion.local, self.local_1)
        self.assertFalse(asignacion.es_principal)

    def test_baja_de_principal_promueve_otro_local(self):
        """Al dar de baja el principal se promueve otra asignacion activa."""
        self.client.force_authenticate(self.admin)

        response = self.client.delete(
            f"{self.asignaciones_url}{self.asignacion_multi_1.pk}/"
        )
        self.assertEqual(response.status_code, 204)

        self.asignacion_multi_2.refresh_from_db()
        self.assertTrue(self.asignacion_multi_2.es_principal)

    def test_reactivar_asignacion_no_choca_con_la_restriccion_unica(self):
        """Recrear un par dado de baja reactiva la fila existente."""
        self.client.force_authenticate(self.admin)

        response = self.client.delete(
            f"{self.asignaciones_url}{self.asignacion_1.pk}/"
        )
        self.assertEqual(response.status_code, 204)

        response = self.client.post(
            self.asignaciones_url,
            {
                "trabajador": self.trabajador_1.pk,
                "local": self.local_1.pk,
                "es_principal": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.asignacion_1.refresh_from_db()
        self.assertTrue(self.asignacion_1.activo)
        self.assertTrue(self.asignacion_1.es_principal)

    def test_no_marca_principal_una_asignacion_inactiva(self):
        """Una asignacion inactiva no puede ser principal."""
        self.client.force_authenticate(self.admin)
        self.client.delete(
            f"{self.asignaciones_url}{self.asignacion_multi_2.pk}/"
        )

        response = self.client.post(
            f"{self.asignaciones_url}{self.asignacion_multi_2.pk}"
            "/marcar-principal/",
            format="json",
        )

        self.assertEqual(response.status_code, 400)
