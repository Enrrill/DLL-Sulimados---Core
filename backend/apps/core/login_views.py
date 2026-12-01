"""Vistas de autenticacion del modulo nucleo (core)."""

from rest_framework import status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView

from backend.apps.core.services import LoginAttemptService


class LoginView(TokenObtainPairView):
    """Inicia sesion con JWT y controla los intentos fallidos."""

    failed_message = "Credenciales incorrectas."
    locked_message = "Demasiados intentos fallidos. Intenta mas tarde."

    def post(self, request, *args, **kwargs):
        """Valida las credenciales aplicando el bloqueo por intentos.
        Recibe la peticion con nombre_usuario y password. Retorna los
        tokens si son correctas, o un error con mensaje generico.
        """
        username = str(request.data.get("nombre_usuario", ""))
        attempts = LoginAttemptService(username)

        if attempts.is_locked():
            return Response(
                {"detail": self.locked_message},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        try:
            response = super().post(request, *args, **kwargs)
        except AuthenticationFailed:
            attempts.register_failure()
            return Response(
                {"detail": self.failed_message},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        attempts.reset_attempts()
        return response
