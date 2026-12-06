import pytest
from django.test import Client

pytestmark = pytest.mark.django_db


def test_session_endpoints_require_csrf_and_manage_login(django_user_model):
    user = django_user_model.objects.create_user(
        username="rafael", password="safe-password"
    )
    client = Client(enforce_csrf_checks=True)

    csrf_response = client.get("/api/accounts/csrf/")
    assert csrf_response.status_code == 200
    csrf_token = csrf_response.json()["csrfToken"]

    blocked = client.post(
        "/api/accounts/session/",
        {"username": user.username, "password": "safe-password"},
        content_type="application/json",
    )
    assert blocked.status_code == 403

    logged_in = client.post(
        "/api/accounts/session/",
        {"username": user.username, "password": "safe-password"},
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert logged_in.status_code == 200
    assert logged_in.json()["username"] == user.username
    assert client.get("/api/accounts/session/").status_code == 200

    csrf_token = client.get("/api/accounts/csrf/").json()["csrfToken"]
    logged_out = client.delete("/api/accounts/session/", HTTP_X_CSRFTOKEN=csrf_token)
    assert logged_out.status_code == 204
