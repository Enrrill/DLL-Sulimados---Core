"""Pruebas de la API de locales (RF-01) y su control de alcance."""

from rest_framework.test import APITestCase

from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario


class LocalApiTest(APITestCase):
    """Cubre lectura por alcance, CRUD administrativo y baja logica."""

    url = "/api/v1/core/locales/"

    @classmethod
    def setUpTestData(cls):
        cls.local = Local.objects.create(
            codigo="L01",
            nombre="Principal",
            persona_contacto="Ana",
        )
        cls.local_2 = Local.objects.create(codigo="L02", nombre="Secundario")
        cls.admin = Usuario.objects.create_user(
            nombre_usuario="admin",
            correo="admin@example.com",
            password="Admin-Clave-123",
            rol=RolUsuario.ADMINISTRADOR,
            es_global=True,
        )
        cls.gerente = Usuario.objects.create_user(
            nombre_usuario="gerente",
            correo="gerente@example.com",
            password="Gerente-Clave-123",
            rol=RolUsuario.GERENTE,
            local=cls.local,
        )
        cls.operario = Usuario.objects.create_user(
            nombre_usuario="operario",
            correo="operario@example.com",
            password="Operario-Clave-123",
            rol=RolUsuario.OPERARIO,
            local=cls.local,
        )
        cls.vendedor = Usuario.objects.create_user(
            nombre_usuario="vendedor",
            correo="vendedor@example.com",
            password="Vendedor-Clave-123",
            rol=RolUsuario.VENDEDOR,
            local=cls.local_2,
        )
        cls.sin_local = Usuario.objects.create_user(
            nombre_usuario="sinlocal",
            correo="sinlocal@example.com",
            password="Sinlocal-Clave-123",
            rol=RolUsuario.GERENTE,
        )

    def test_operario_puede_listar_su_local(self):
        """Un operario no debe recibir 403 al consultar locales."""
        self.client.force_authenticate(self.operario)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["id"], self.local.pk)

    def test_vendedor_ve_solo_su_local(self):
        """El vendedor ve unicamente el local asignado."""
        self.client.force_authenticate(self.vendedor)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["id"], self.local_2.pk)

    def test_admin_ve_todos_los_locales(self):
        """El administrador global ve todos los locales activos."""
        self.client.force_authenticate(self.admin)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 2)

    def test_admin_sin_bandera_global_ve_todos_los_locales(self):
        """El rol administrador implica alcance global."""
        self.admin.es_global = False
        self.admin.save(update_fields=["es_global"])
        self.client.force_authenticate(self.admin)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 2)

    def test_usuario_no_ve_otro_local(self):
        """Un gerente no puede consultar un local fuera de su alcance."""
        self.client.force_authenticate(self.gerente)

        response = self.client.get(f"{self.url}{self.local_2.pk}/")

        self.assertEqual(response.status_code, 404)

    def test_usuario_sin_local_no_ve_locales(self):
        """Un usuario no global sin local no ve ningun local."""
        self.client.force_authenticate(self.sin_local)

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 0)

    def test_admin_crea_local_con_persona_contacto(self):
        """El alta incluye la persona de contacto del local."""
        self.client.force_authenticate(self.admin)

        response = self.client.post(
            self.url,
            {
                "codigo": "L03",
                "nombre": "Tercero",
                "direccion": "Calle 3",
                "telefono": "555-0000",
                "persona_contacto": "Luis",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        local = Local.objects.get(codigo="L03")
        self.assertEqual(local.persona_contacto, "Luis")

    def test_gerente_no_puede_crear_local(self):
        """Solo el administrador puede escribir locales."""
        self.client.force_authenticate(self.gerente)

        response = self.client.post(
            self.url,
            {"codigo": "L03", "nombre": "Tercero"},
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_admin_actualiza_local(self):
        """El administrador puede editar los datos del local."""
        self.client.force_authenticate(self.admin)

        response = self.client.patch(
            f"{self.url}{self.local.pk}/",
            {"nombre": "Principal Renombrado"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.local.refresh_from_db()
        self.assertEqual(self.local.nombre, "Principal Renombrado")

    def test_baja_logica_y_reactivacion(self):
        """La baja no elimina la fila y permite reactivar el local."""
        self.client.force_authenticate(self.admin)

        response = self.client.delete(f"{self.url}{self.local_2.pk}/")
        self.assertEqual(response.status_code, 204)
        self.local_2.refresh_from_db()
        self.assertFalse(self.local_2.activo)

        response = self.client.get(self.url)
        self.assertEqual(response.data["count"], 1)

        response = self.client.get(self.url, {"activo": "false"})
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["id"], self.local_2.pk)

        response = self.client.post(
            f"{self.url}{self.local_2.pk}/reactivar/", format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.local_2.refresh_from_db()
        self.assertTrue(self.local_2.activo)

        response = self.client.get(self.url)
        self.assertEqual(response.data["count"], 2)

    def test_codigo_duplicado_devuelve_400(self):
        """El codigo de local sigue siendo unico."""
        self.client.force_authenticate(self.admin)

        response = self.client.post(
            self.url,
            {"codigo": "L01", "nombre": "Duplicado"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("codigo", response.data)
