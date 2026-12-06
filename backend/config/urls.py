from django.contrib import admin
from django.urls import include, path

from config.alert_receiver import receive_alerts
from config.health import health_check

urlpatterns = [
    path("health/", health_check, name="health"),
    path("internal/alerts/", receive_alerts, name="alert-receiver"),
    path("", include("django_prometheus.urls")),
    path("admin/", admin.site.urls),
    path("api/accounts/", include("apps.accounts.api.urls")),
    path("api/dashboard/activity/", include("apps.activity_logs.api.urls")),
    path("api/dashboard/", include("apps.dashboard.api.urls")),
    path("api/notifications/", include("apps.notifications.api.urls")),
]
