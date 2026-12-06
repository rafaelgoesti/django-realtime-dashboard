from datetime import timedelta

import pytest
from django.core.management import call_command
from django.utils import timezone

from apps.activity_logs.models import ActivityLog
from apps.notifications.models import Notification, OutboxEvent

pytestmark = pytest.mark.django_db


def test_retention_removes_only_expired_records(django_user_model):
    user = django_user_model.objects.create_user(
        username="retention-owner", password="safe-password"
    )
    old = timezone.now() - timedelta(days=40)
    old_activity = ActivityLog.objects.create(
        user=user, action="login", description="Antigo"
    )
    ActivityLog.objects.filter(pk=old_activity.pk).update(created_at=old)
    recent_activity = ActivityLog.objects.create(
        user=user, action="login", description="Recente"
    )

    old_read = Notification.objects.create(user=user, title="Antiga", message="Lida")
    Notification.objects.filter(pk=old_read.pk).update(read_at=old, created_at=old)
    old_unread = Notification.objects.create(
        user=user, title="Antiga", message="Não lida"
    )
    Notification.objects.filter(pk=old_unread.pk).update(created_at=old)
    recent_read = Notification.objects.create(
        user=user, title="Recente", message="Lida"
    )
    recent_read.read_at = timezone.now()
    recent_read.save(update_fields=["read_at"])

    outbox_notification = Notification.objects.create(
        user=user, title="Entrega antiga", message="Já entregue"
    )
    outbox_event = OutboxEvent.objects.create(
        notification=outbox_notification,
        recipient_id=str(user.pk),
        payload={"id": str(outbox_notification.pk)},
        delivered_at=old,
    )
    OutboxEvent.objects.filter(pk=outbox_event.pk).update(created_at=old)

    call_command("purge_expired_data", days=30, outbox_days=30, verbosity=0)

    assert not ActivityLog.objects.filter(pk=old_activity.pk).exists()
    assert ActivityLog.objects.filter(pk=recent_activity.pk).exists()
    assert not Notification.objects.filter(pk=old_read.pk).exists()
    assert Notification.objects.filter(pk=old_unread.pk).exists()
    assert Notification.objects.filter(pk=recent_read.pk).exists()
    assert not OutboxEvent.objects.filter(pk=outbox_event.pk).exists()
