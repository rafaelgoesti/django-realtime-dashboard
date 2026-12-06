from django.db import transaction
from django.utils import timezone

from apps.notifications.events import publish_notification_created
from apps.notifications.models import Notification


@transaction.atomic
def create_notification(*, user, title: str, message: str) -> Notification:
    notification = Notification.objects.create(user=user, title=title, message=message)
    transaction.on_commit(
        lambda: publish_notification_created(
            notification_id=str(notification.pk),
            user_id=notification.user_id,
            title=notification.title,
            message=notification.message,
        )
    )
    return notification


@transaction.atomic
def mark_notification_as_read(*, user, notification_id) -> Notification:
    notification = Notification.objects.select_for_update().get(
        pk=notification_id,
        user=user,
    )
    if notification.read_at is None:
        notification.read_at = timezone.now()
        notification.save(update_fields=["read_at"])
    return notification
