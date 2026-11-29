"""Pruebas del módulo núcleo e identidad."""

from decimal import Decimal
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APITestCase

from backend.apps.core.choices import TipoComprobante
from backend.apps.core.models import ContadorCorrelativo, Local, TasaCambio, Usuario


class CoreModelsTest(TestCase):
    def setUp(self):
        self.local = Local.objects.create(
            codigo="L01",
            nombre="Local Principal",
            persona_contacto="Admin Central",
        )
        self.user = Usuario.objects.create_user(
            nombre_usuario="testuser",
            correo="test@example.com",
            password="securepassword",
        )

    def test_crear_local(self):
        self.assertEqual(str(self.local), "L01 - Local Principal")
        self.assertEqual(self.local.persona_contacto, "Admin Central")

    def test_crear_usuario(self):
        self.assertTrue(self.user.check_password("securepassword"))
        self.assertTrue(self.user.is_active)
        self.assertFalse(self.user.is_staff)

    def test_tasa_cambio_y_obtener_vigente(self):
        tasa = TasaCambio.objects.create(
            fecha_vigencia=timezone.now().date(),
            dolares_a_bs=Decimal("36.5000"),
            registrado_por=self.user,
        )
        self.assertIn("36.5000", str(tasa))
        vigente = TasaCambio.obtener_vigente()
        self.assertIsNotNone(vigente)
        self.assertEqual(vigente.dolares_a_bs, Decimal("36.5000"))

    def test_contador_correlativo_obtener_siguiente(self):
        correlativo_1 = ContadorCorrelativo.obtener_siguiente(
            tipo_comprobante=TipoComprobante.FACTURA,
            local=self.local,
            anio=2026,
            prefijo="FAC",
        )
        self.assertEqual(correlativo_1, "FAC-2026-000001")

        correlativo_2 = ContadorCorrelativo.obtener_siguiente(
            tipo_comprobante=TipoComprobante.FACTURA,
            local=self.local,
            anio=2026,
            prefijo="FAC",
        )
        self.assertEqual(correlativo_2, "FAC-2026-000002")

        contador = ContadorCorrelativo.objects.get(
            tipo_comprobante=TipoComprobante.FACTURA,
            local=self.local,
            anio=2026,
        )
        self.assertEqual(contador.numero_actual, 2)


class CoreAuthSessionTest(APITestCase):
    def setUp(self):
        self.client.enforce_csrf_checks = True
        self.local = Local.objects.create(
            codigo="L01",
            nombre="Local Principal",
        )
        self.user = Usuario.objects.create_user(
            nombre_usuario="testuser",
            correo="test@example.com",
            password="securepassword",
            local=self.local,
        )

    def obtener_csrf(self):
        response = self.client.get("/api/v1/core/auth/csrf/")
        self.assertEqual(response.status_code, 200)
        return self.client.cookies["csrftoken"].value

    def test_login_perfil_y_logout_por_sesion(self):
        csrf_token = self.obtener_csrf()
        response = self.client.post(
            "/api/v1/core/auth/login/",
            {"nombre_usuario": "testuser", "password": "securepassword"},
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["nombre_usuario"], "testuser")
        self.assertIn("sessionid", self.client.cookies)

        response = self.client.get("/api/v1/core/perfil/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["id"], self.user.id)

        response = self.client.post(
            "/api/v1/core/auth/logout/",
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(response.status_code, 204)

        response = self.client.get("/api/v1/core/perfil/")
        self.assertEqual(response.status_code, 403)

    def test_login_rechaza_credenciales_invalidas(self):
        csrf_token = self.obtener_csrf()
        response = self.client.post(
            "/api/v1/core/auth/login/",
            {"nombre_usuario": "testuser", "password": "incorrecta"},
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        self.assertEqual(response.status_code, 401)

    def test_login_rechaza_campos_incompletos(self):
        csrf_token = self.obtener_csrf()
        response = self.client.post(
            "/api/v1/core/auth/login/",
            {"nombre_usuario": "testuser"},
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        self.assertEqual(response.status_code, 400)

    def test_login_sin_token_csrf_es_rechazado(self):
        response = self.client.post(
            "/api/v1/core/auth/login/",
            {"nombre_usuario": "testuser", "password": "securepassword"},
        )

        self.assertEqual(response.status_code, 403)

    def test_usuario_inactivo_no_puede_iniciar_sesion(self):
        self.user.activo = False
        self.user.save(update_fields=["activo"])
        csrf_token = self.obtener_csrf()

        response = self.client.post(
            "/api/v1/core/auth/login/",
            {"nombre_usuario": "testuser", "password": "securepassword"},
            HTTP_X_CSRFTOKEN=csrf_token,
        )

        self.assertEqual(response.status_code, 401)

    def test_perfil_y_logout_sin_sesion_son_rechazados(self):
        response = self.client.get("/api/v1/core/perfil/")
        self.assertEqual(response.status_code, 403)

        response = self.client.post("/api/v1/core/auth/logout/")
        self.assertEqual(response.status_code, 403)

    def test_vendedor_no_puede_listar_usuarios(self):
        self.user.rol = "vendedor"
        self.user.save(update_fields=["rol"])
        csrf_token = self.obtener_csrf()

        response = self.client.post(
            "/api/v1/core/auth/login/",
            {"nombre_usuario": "testuser", "password": "securepassword"},
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.get("/api/v1/core/usuarios/")
        self.assertEqual(response.status_code, 403)

    def test_administrador_puede_listar_usuarios(self):
        self.user.rol = "admin"
        self.user.save(update_fields=["rol"])
        csrf_token = self.obtener_csrf()

        response = self.client.post(
            "/api/v1/core/auth/login/",
            {"nombre_usuario": "testuser", "password": "securepassword"},
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.get("/api/v1/core/usuarios/")
        self.assertEqual(response.status_code, 200)

    def test_gerente_puede_ver_locales_pero_no_crearlos(self):
        self.user.rol = "gerente"
        self.user.save(update_fields=["rol"])
        csrf_token = self.obtener_csrf()

        response = self.client.post(
            "/api/v1/core/auth/login/",
            {"nombre_usuario": "testuser", "password": "securepassword"},
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.get("/api/v1/core/locales/")
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            "/api/v1/core/locales/",
            {"codigo": "L02", "nombre": "Local Secundario"},
            HTTP_X_CSRFTOKEN=csrf_token,
        )
        self.assertEqual(response.status_code, 403)
