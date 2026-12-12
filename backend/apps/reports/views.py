"""Vistas de API para el módulo reportes."""

from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from backend.apps.core.permissions import SoloAdministrador, UsuarioActivo
from backend.apps.reports.serializers import PeriodoSerializer
from backend.apps.reports.services import (
    CalculadorDeMetricas,
    DashboardService,
)


class DashboardView(APIView):
    """Dashboard del local del usuario, o de todos si es global (RF-56)."""

    permission_classes = [UsuarioActivo]

    def get(self, request):
        """Recibe la petición y retorna el resumen del dashboard."""
        return Response(DashboardService(request.user).resumen())


class MetricasView(APIView):
    """Métricas generales de la empresa, solo para administradores."""

    permission_classes = [SoloAdministrador]

    def get(self, request):
        """Recibe anio y mes opcionales y retorna las métricas."""
        periodo = PeriodoSerializer(data=request.query_params)
        periodo.is_valid(raise_exception=True)
        hoy = timezone.localdate()
        return Response(
            CalculadorDeMetricas().resumen(
                periodo.validated_data.get("anio", hoy.year),
                periodo.validated_data.get("mes", hoy.month),
            )
        )
