import asyncio

import pytest
from asgiref.sync import sync_to_async
from channels.layers import get_channel_layer
from channels.testing import WebsocketCommunicator
from django.test import Client

from config.asgi import application


def get_session_cookie(user):
    client = Client()
    client.force_login(user)
    return client.cookies["sessionid"].value


@pytest.mark.asyncio
@pytest.mark.django_db(transaction=True)
async def test_staff_receives_metrics_snapshot_and_updates(django_user_model):
    user = await sync_to_async(django_user_model.objects.create_user)(
        username="admin", password="safe-password", is_staff=True
    )
    cookie = await sync_to_async(get_session_cookie)(user)
    communicator = WebsocketCommunicator(
        application,
        "/ws/dashboard/",
        headers=[
            (b"cookie", f"sessionid={cookie}".encode()),
            (b"origin", b"http://localhost:5173"),
        ],
    )

    connected, _ = await communicator.connect()
    assert connected
    snapshot = await communicator.receive_json_from(timeout=3)
    assert snapshot["event"] == "metrics.updated"

    await get_channel_layer().group_send(
        f"dashboard_user_{user.pk}",
        {
            "type": "metrics.updated",
            "version": 1,
            "event_id": "pytest-event",
            "occurred_at": "2026-01-01T00:00:00+00:00",
            "data": {"total_users": 4, "active_users": 3},
        },
    )
    update = await communicator.receive_json_from(timeout=3)
    assert update["data"] == {"total_users": 4, "active_users": 3}
    await communicator.disconnect()


@pytest.mark.asyncio
@pytest.mark.django_db(transaction=True)
async def test_non_staff_cannot_connect_to_dashboard(django_user_model):
    user = await sync_to_async(django_user_model.objects.create_user)(
        username="member", password="safe-password"
    )
    cookie = await sync_to_async(get_session_cookie)(user)
    communicator = WebsocketCommunicator(
        application,
        "/ws/dashboard/",
        headers=[
            (b"cookie", f"sessionid={cookie}".encode()),
            (b"origin", b"http://localhost:5173"),
        ],
    )

    connected, close_code = await communicator.connect()
    assert not connected
    assert close_code == 4401


@pytest.mark.asyncio
@pytest.mark.django_db(transaction=True)
async def test_dashboard_and_notification_events_can_arrive_together(django_user_model):
    user = await sync_to_async(django_user_model.objects.create_user)(
        username="admin", password="safe-password", is_staff=True
    )
    cookie = await sync_to_async(get_session_cookie)(user)
    headers = [
        (b"cookie", f"sessionid={cookie}".encode()),
        (b"origin", b"http://localhost:5173"),
    ]
    dashboard = WebsocketCommunicator(application, "/ws/dashboard/", headers=headers)
    notifications = WebsocketCommunicator(
        application, "/ws/notifications/", headers=headers
    )
    dashboard_connected, _ = await dashboard.connect()
    notifications_connected, _ = await notifications.connect()
    assert dashboard_connected and notifications_connected
    await dashboard.receive_json_from(timeout=3)

    channel_layer = get_channel_layer()
    await asyncio.gather(
        channel_layer.group_send(
            f"dashboard_user_{user.pk}",
            {
                "type": "metrics.updated",
                "version": 1,
                "event_id": "parallel-metrics",
                "occurred_at": "2026-01-01T00:00:00+00:00",
                "data": {"total_users": 2, "active_users": 2},
            },
        ),
        channel_layer.group_send(
            f"notifications_user_{user.pk}",
            {
                "type": "notification.created",
                "version": 1,
                "event_id": "parallel-notification",
                "occurred_at": "2026-01-01T00:00:00+00:00",
                "data": {"id": "event-1", "title": "Aviso", "message": "Teste"},
            },
        ),
    )
    metrics_event, notification_event = await asyncio.gather(
        dashboard.receive_json_from(timeout=3),
        notifications.receive_json_from(timeout=3),
    )
    assert metrics_event["event_id"] == "parallel-metrics"
    assert notification_event["event_id"] == "parallel-notification"
    await dashboard.disconnect()
    await notifications.disconnect()
