import json

import pytest
from django.test import Client

from apps.notifications.models import Notification, OutboxEvent

pytestmark = pytest.mark.django_db


def test_alert_receiver_authenticates_and_deduplicates(
    tmp_path, settings, django_user_model
):
    token_file = tmp_path / "alert-token"
    token_file.write_text("private-alert-token", encoding="utf-8")
    settings.ALERT_WEBHOOK_TOKEN_FILE = str(token_file)
    admin = django_user_model.objects.create_user(
        username="alert-admin", password="safe-password", is_staff=True
    )
    django_user_model.objects.create_user(username="member", password="safe-password")
    payload = {
        "alerts": [
            {
                "status": "firing",
                "fingerprint": "backend-down-1",
                "labels": {"severity": "critical", "alertname": "BackendDown"},
                "annotations": {
                    "summary": "Backend indisponível",
                    "description": "Prometheus perdeu a conexão.",
                },
            }
        ]
    }
    client = Client()
    assert (
        client.post(
            "/internal/alerts/",
            data=json.dumps(payload),
            content_type="application/json",
        ).status_code
        == 401
    )

    headers = {"HTTP_AUTHORIZATION": "Bearer private-alert-token"}
    first = client.post(
        "/internal/alerts/",
        data=json.dumps(payload),
        content_type="application/json",
        **headers,
    )
    duplicate = client.post(
        "/internal/alerts/",
        data=json.dumps(payload),
        content_type="application/json",
        **headers,
    )

    assert first.status_code == 202
    assert duplicate.status_code == 202
    assert Notification.objects.filter(user=admin).count() == 1
    assert OutboxEvent.objects.count() == 1
