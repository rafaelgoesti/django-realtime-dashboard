from django.urls import path

from apps.dashboard.api.views import DashboardMetricsView

urlpatterns = [
    path("metrics/", DashboardMetricsView.as_view(), name="dashboard-metrics")
]
