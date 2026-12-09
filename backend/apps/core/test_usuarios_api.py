"""Pruebas de la API de gestion de usuarios (RF-02, RF-03)."""

from rest_framework.test import APIClient, APITestCase

from backend.apps.core.choices import RolUsuario
from backend.apps.core.models import Local, Usuario


class UsuarioApiTest(APITestCase):
    """Cubre alta, edicion, baja, reactivacion y reset de contrasena."""

    url = "/api/v1/core/usuarios/"
    token_url = "/api/v1/auth/token/"
    refresh_url = "/api/v1/auth/token/refresh/"

    @classmethod
    def setUpTestData(cls):
        cls.local = Local.objects.create(codigo="L01", nombre="Principal")
        cls.local_2 = Local.objects.create(codigo="L02", nombre="Secundario")
        cls.admin = Usuario.objects.create_user(
            nombre_usuario="admin",
            correo="admin@example.com",
            password="Admin-Clave-123",
            rol=RolUsuario.ADMINISTRADOR,
            es_global=True,
        )
        cls.vendedor = Usuario.objects.create_user(
            nombre_usuario="vendedor",
            correo="vendedor@example.com",
            password="Vendedor-Clave-123",
            rol=RolUsuario.VENDEDOR,
            local=cls.local,
        )
        cls.inactivo = Usuario.objects.create_user(
            nombre_usuario="inactivo",
            correo="inactivo@example.com",
            password="Inactivo-Clave-123",
            rol=RolUsuario.OPERARIO,
            local=cls.local,
            activo=False,
        )

    def setUp(self):
        self.client.force_authenticate(self.admin)

    def test_admin_crea_usuario(self):
        """Un administrador puede crear un usuario con local asignado."""
        response = self.client.post(
            self.url,
            {
                "nombre_usuario": "nuevo",
                "correo": "nuevo@example.com",
                "nombre": "Nuevo",
                "apellido": "Usuario",
                "rol": RolUsuario.VENDEDOR,
                "local": self.local.pk,
                "es_global": False,
                "password": "Nueva-Clave-123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        usuario = Usuario.objects.get(nombre_usuario="nuevo")
        self.assertTrue(usuario.check_password("Nueva-Clave-123"))
        self.assertEqual(usuario.local, self.local)
        self.assertFalse(usuario.es_global)

    def test_crear_admin_lo_marca_global(self):
        """El rol administrador fuerza el alcance global."""
        response = self.client.post(
            self.url,
            {
                "nombre_usuario": "admin2",
                "correo": "admin2@example.com",
                "rol": RolUsuario.ADMINISTRADOR,
                "es_global": False,
                "password": "Admin2-Clave-123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(Usuario.objects.get(nombre_usuario="admin2").es_global)

    def test_usuario_no_global_requiere_local(self):
        """Un usuario no global sin local es rechazado."""
        response = self.client.post(
            self.url,
            {
                "nombre_usuario": "sinlocal",
                "correo": "sinlocal@example.com",
                "rol": RolUsuario.VENDEDOR,
                "es_global": False,
                "password": "Sinlocal-Clave-123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("local", response.data)
        self.assertFalse(
            Usuario.objects.filter(nombre_usuario="sinlocal").exists()
        )

    def test_nombre_usuario_duplicado_devuelve_400(self):
        """El nombre de usuario duplicado no produce un error 500."""
        response = self.client.post(
            self.url,
            {
                "nombre_usuario": "vendedor",
                "correo": "otro@example.com",
                "rol": RolUsuario.VENDEDOR,
                "local": self.local.pk,
                "password": "Otra-Clave-123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("nombre_usuario", response.data)

    def test_usuario_no_admin_no_puede_crear(self):
        """Un vendedor no puede acceder a la gestion de usuarios."""
        self.client.force_authenticate(self.vendedor)

        response = self.client.post(
            self.url,
            {
                "nombre_usuario": "bloqueado",
                "correo": "bloqueado@example.com",
                "rol": RolUsuario.VENDEDOR,
                "local": self.local.pk,
                "password": "Bloqueado-Clave-123",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 403)

    def test_listado_incluye_inactivos_y_filtra(self):
        """El administrador ve todos los usuarios y puede filtrar por estado."""
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 3)

        response = self.client.get(self.url, {"activo": "false"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["id"], self.inactivo.pk)

    def test_actualizar_usuario_y_contrasena(self):
        """La edicion administrativa puede cambiar datos y contrasena."""
        response = self.client.patch(
            f"{self.url}{self.vendedor.pk}/",
            {
                "nombre": "Vendedor Actualizado",
                "password": "Otra-Clave-456",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.vendedor.refresh_from_db()
        self.assertEqual(self.vendedor.nombre, "Vendedor Actualizado")
        self.assertTrue(self.vendedor.check_password("Otra-Clave-456"))

    def test_desactivar_y_reactivar_usuario(self):
        """La baja es logica y la reactivacion restaura el acceso."""
        response = self.client.delete(f"{self.url}{self.vendedor.pk}/")
        self.assertEqual(response.status_code, 204)
        self.vendedor.refresh_from_db()
        self.assertFalse(self.vendedor.activo)

        response = self.client.post(
            f"{self.url}{self.vendedor.pk}/activar/", format="json"
        )
        self.assertEqual(response.status_code, 200)
        self.vendedor.refresh_from_db()
        self.assertTrue(self.vendedor.activo)

    def test_admin_no_puede_desactivarse_a_si_mismo(self):
        """El administrador no puede cerrar su propia cuenta."""
        response = self.client.delete(f"{self.url}{self.admin.pk}/")

        self.assertEqual(response.status_code, 400)
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.activo)

    def test_restablecer_password_revoca_refresh_tokens(self):
        """El reset administrativo invalida las sesiones abiertas."""
        login = APIClient().post(
            self.token_url,
            {
                "nombre_usuario": self.vendedor.nombre_usuario,
                "password": "Vendedor-Clave-123",
            },
            format="json",
        )
        self.assertEqual(login.status_code, 200)
        old_refresh = login.data["refresh"]

        response = self.client.post(
            f"{self.url}{self.vendedor.pk}/restablecer-password/",
            {"password": "Reset-Clave-789"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.vendedor.refresh_from_db()
        self.assertTrue(self.vendedor.check_password("Reset-Clave-789"))

        replay = APIClient().post(
            self.refresh_url,
            {"refresh": old_refresh},
            format="json",
        )
        self.assertEqual(replay.status_code, 401)

    def test_restablecer_password_debil_devuelve_400(self):
        """La contrasena de reset debe cumplir los validadores."""
        response = self.client.post(
            f"{self.url}{self.vendedor.pk}/restablecer-password/",
            {"password": "123"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.vendedor.refresh_from_db()
        self.assertTrue(self.vendedor.check_password("Vendedor-Clave-123"))
