"""URLs de la API para el módulo reportes."""

from django.urls import path

from backend.apps.reports.views import DashboardView, MetricasView

urlpatterns = [
    path("dashboard/", DashboardView.as_view(), name="reports_dashboard"),
    path("metrics/", MetricasView.as_view(), name="reports_metrics"),
]
