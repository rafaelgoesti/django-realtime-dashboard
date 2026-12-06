from uuid import uuid4

import pytest
from rest_framework.test import APIClient

from apps.notifications.models import Notification, OutboxEvent
from apps.notifications.services.notifications import create_notification

pytestmark = pytest.mark.django_db


def test_idempotency_creates_one_notification_and_outbox_event(django_user_model):
    user = django_user_model.objects.create_user(
        username="owner", password="safe-password"
    )
    key = str(uuid4())

    first = create_notification(
        user=user, title="Aviso", message="Primeiro", idempotency_key=key
    )
    second = create_notification(
        user=user, title="Aviso diferente", message="Duplicado", idempotency_key=key
    )

    assert first.pk == second.pk
    assert Notification.objects.filter(user=user).count() == 1
    assert OutboxEvent.objects.filter(notification=first).count() == 1


def test_notification_api_only_exposes_and_updates_owners_notification(
    django_user_model,
    django_assert_num_queries,
):
    owner = django_user_model.objects.create_user(
        username="owner", password="safe-password"
    )
    other = django_user_model.objects.create_user(
        username="other", password="safe-password"
    )
    notification = Notification.objects.create(
        user=owner, title="Aviso", message="Texto"
    )
    private_notification = Notification.objects.create(
        user=other, title="Privado", message="Não deve aparecer"
    )
    client = APIClient()
    client.force_authenticate(owner)

    with django_assert_num_queries(2):
        listing = client.get("/api/notifications/")
    assert listing.status_code == 200
    assert [item["id"] for item in listing.json()["results"]] == [str(notification.pk)]
    assert (
        client.post(f"/api/notifications/{private_notification.pk}/read/").status_code
        == 404
    )
    assert (
        client.post(f"/api/notifications/{notification.pk}/read/").json()["read"]
        is True
    )
