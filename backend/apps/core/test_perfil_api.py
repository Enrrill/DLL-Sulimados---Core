"""Pruebas del perfil propio y cambio de contrasena (RF-03)."""

from rest_framework.test import APIClient, APITestCase

from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario


class PerfilApiTest(APITestCase):
    """Cubre consulta, edicion y cambio de contrasena del perfil."""

    perfil_url = "/api/v1/core/perfil/"
    cambiar_url = "/api/v1/core/perfil/cambiar-password/"
    token_url = "/api/v1/auth/token/"
    refresh_url = "/api/v1/auth/token/refresh/"

    @classmethod
    def setUpTestData(cls):
        cls.local = Local.objects.create(codigo="L01", nombre="Principal")
        cls.local_2 = Local.objects.create(codigo="L02", nombre="Secundario")
        cls.user = Usuario.objects.create_user(
            nombre_usuario="perfil",
            correo="perfil@example.com",
            password="Perfil-Clave-123",
            nombre="Nombre",
            apellido="Apellido",
            rol=RolUsuario.VENDEDOR,
            local=cls.local,
        )
        cls.otro = Usuario.objects.create_user(
            nombre_usuario="otro",
            correo="otro@example.com",
            password="Otro-Clave-123",
            rol=RolUsuario.VENDEDOR,
            local=cls.local_2,
        )

    def setUp(self):
        self.client.force_authenticate(self.user)

    def test_get_perfil_devuelve_datos_del_usuario(self):
        """El perfil devuelve el usuario autenticado y su local."""
        response = self.client.get(self.perfil_url)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["nombre_usuario"], "perfil")
        self.assertEqual(response.data["local_info"]["codigo"], "L01")

    def test_patch_perfil_solo_cambia_campos_editables(self):
        """Rol, local y alcance no se pueden modificar desde el perfil."""
        response = self.client.patch(
            self.perfil_url,
            {
                "nombre": "Nombre Nuevo",
                "apellido": "Apellido Nuevo",
                "correo": "perfil.nuevo@example.com",
                "rol": RolUsuario.ADMINISTRADOR,
                "local": self.local_2.pk,
                "es_global": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.nombre, "Nombre Nuevo")
        self.assertEqual(self.user.apellido, "Apellido Nuevo")
        self.assertEqual(self.user.correo, "perfil.nuevo@example.com")
        self.assertEqual(self.user.rol, RolUsuario.VENDEDOR)
        self.assertEqual(self.user.local, self.local)
        self.assertFalse(self.user.es_global)

    def test_patch_perfil_rechaza_correo_duplicado(self):
        """El correo del perfil sigue siendo unico."""
        response = self.client.patch(
            self.perfil_url,
            {"correo": "otro@example.com"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("correo", response.data)

    def test_cambiar_password_revoca_tokens_y_permite_login_nuevo(self):
        """El cambio de contrasena invalida el refresh anterior."""
        client = APIClient()
        login = client.post(
            self.token_url,
            {
                "nombre_usuario": self.user.nombre_usuario,
                "password": "Perfil-Clave-123",
            },
            format="json",
        )
        self.assertEqual(login.status_code, 200)
        access = login.data["access"]
        refresh = login.data["refresh"]

        client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        response = client.post(
            self.cambiar_url,
            {
                "password_actual": "Perfil-Clave-123",
                "password_nuevo": "Perfil-Clave-456",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        replay = APIClient().post(
            self.refresh_url,
            {"refresh": refresh},
            format="json",
        )
        self.assertEqual(replay.status_code, 401)

        new_login = APIClient().post(
            self.token_url,
            {
                "nombre_usuario": self.user.nombre_usuario,
                "password": "Perfil-Clave-456",
            },
            format="json",
        )
        self.assertEqual(new_login.status_code, 200)

    def test_cambiar_password_valida_la_actual(self):
        """Una contrasena actual incorrecta no modifica el perfil."""
        response = self.client.post(
            self.cambiar_url,
            {
                "password_actual": "incorrecta",
                "password_nuevo": "Perfil-Clave-456",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("password_actual", response.data)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("Perfil-Clave-123"))

    def test_cambiar_password_rechaza_la_misma(self):
        """La contrasena nueva debe ser diferente de la actual."""
        response = self.client.post(
            self.cambiar_url,
            {
                "password_actual": "Perfil-Clave-123",
                "password_nuevo": "Perfil-Clave-123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("password_nuevo", response.data)

    def test_cambiar_password_rechaza_clave_debil(self):
        """La contrasena nueva pasa por los validadores de Django."""
        response = self.client.post(
            self.cambiar_url,
            {
                "password_actual": "Perfil-Clave-123",
                "password_nuevo": "123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("password", response.data)

    def test_perfil_sin_token_es_rechazado(self):
        """El perfil exige autenticacion."""
        response = APIClient().get(self.perfil_url)

        self.assertEqual(response.status_code, 401)
