from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/accounts/", include("apps.accounts.api.urls")),
    path("api/dashboard/activity/", include("apps.activity_logs.api.urls")),
    path("api/dashboard/", include("apps.dashboard.api.urls")),
    path("api/notifications/", include("apps.notifications.api.urls")),
]
