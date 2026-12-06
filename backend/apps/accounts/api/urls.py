from django.urls import path

from apps.accounts.api.views import SessionView, csrf_token

urlpatterns = [
    path("csrf/", csrf_token, name="csrf-token"),
    path("session/", SessionView.as_view(), name="session"),
]
