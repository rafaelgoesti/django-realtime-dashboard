from django.conf import settings
from django.contrib import admin
from django.contrib.staticfiles.urls import staticfiles_urlpatterns
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)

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

if settings.DEBUG:
    urlpatterns += [
        path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
        path(
            "api/docs/",
            SpectacularSwaggerView.as_view(
                url_name="schema",
                template_name_js="drf_spectacular/swagger_ui_csrf.js",
            ),
            name="swagger-ui",
        ),
        path(
            "api/redoc/",
            SpectacularRedocView.as_view(url_name="schema"),
            name="redoc",
        ),
    ]
    urlpatterns += staticfiles_urlpatterns()
