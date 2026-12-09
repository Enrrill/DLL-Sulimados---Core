"""Pruebas del login con control de intentos fallidos."""

import pytest
from django.core.cache import cache
from rest_framework.test import APIRequestFactory

from backend.apps.core.login_views import LoginView
from backend.apps.core.models import Usuario
from backend.apps.core.services import LoginAttemptService


@pytest.fixture(autouse=True)
def clean_cache():
    """Limpia la caché antes de cada prueba."""
    cache.clear()


@pytest.fixture
def user(db):
    """Crea un usuario de prueba y lo retorna."""
    return Usuario.objects.create_user(
        nombre_usuario="prueba",
        correo="prueba@example.com",
        password="Clave-De-Prueba-123",
    )


def do_login(username, password, ip_address="127.0.0.1"):
    """Envía un login a la vista y retorna la respuesta."""
    request = APIRequestFactory().post(
        "/login/",
        {"nombre_usuario": username, "password": password},
        format="json",
        REMOTE_ADDR=ip_address,
    )
    return LoginView.as_view()(request)


def test_login_ok_returns_tokens(user):
    """Con credenciales correctas la vista entrega los tokens."""
    response = do_login("prueba", "Clave-De-Prueba-123")
    assert response.status_code == 200
    assert "access" in response.data


def test_same_message_for_wrong_password_and_unknown_user(user):
    """El error es idéntico si el usuario no existe o la clave es mala."""
    wrong = do_login("prueba", "clave-mala")
    unknown = do_login("no-existe", "clave-mala")
    assert wrong.status_code == 401
    assert unknown.status_code == 401
    assert wrong.data == unknown.data


def test_locks_after_five_failures(user):
    """Tras cinco fallos el siguiente intento recibe 429."""
    for _ in range(5):
        do_login("prueba", "clave-mala")
    response = do_login("prueba", "clave-mala")
    assert response.status_code == 429


def test_unknown_user_locks_after_five_failures(db):
    """Un usuario inexistente tambien recibe 429 tras cinco fallos."""
    for _ in range(5):
        response = do_login("no-existe", "clave-mala")
        assert response.status_code == 401
    response = do_login("no-existe", "clave-mala")
    assert response.status_code == 429


def test_locked_user_stays_locked_with_correct_password(user):
    """Un usuario bloqueado no entra ni con la clave correcta."""
    for _ in range(5):
        do_login("prueba", "clave-mala")
    response = do_login("prueba", "Clave-De-Prueba-123")
    assert response.status_code == 429


def test_lock_is_isolated_by_ip(user):
    """El bloqueo desde una IP no bloquea al usuario desde otra IP."""
    for _ in range(5):
        do_login("prueba", "clave-mala", "10.0.0.1")
    blocked = do_login("prueba", "Clave-De-Prueba-123", "10.0.0.1")
    allowed = do_login("prueba", "Clave-De-Prueba-123", "10.0.0.2")
    assert blocked.status_code == 429
    assert allowed.status_code == 200


def test_successful_login_resets_counter(user):
    """Un login exitoso reinicia el contador de fallos."""
    do_login("prueba", "clave-mala")
    do_login("prueba", "clave-mala")
    do_login("prueba", "Clave-De-Prueba-123")
    assert LoginAttemptService("prueba", "127.0.0.1").register_failure() == 1
