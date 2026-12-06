import logging
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.notifications.events import publish_notification_created
from apps.notifications.models import Notification, OutboxEvent

logger = logging.getLogger(__name__)


def dispatch_outbox_event(event_id) -> bool:
    with transaction.atomic():
        outbox_event = OutboxEvent.objects.select_for_update().get(pk=event_id)
        if outbox_event.delivered_at is not None:
            return True

        outbox_event.attempts += 1
        attempted_at = timezone.now()
        try:
            delivered = publish_notification_created(
                event_id=str(outbox_event.pk),
                occurred_at=outbox_event.created_at.isoformat(),
                user_id=outbox_event.recipient_id,
                data=outbox_event.payload,
            )
        except Exception as exc:
            delivered = False
            outbox_event.last_error = str(exc)
            logger.exception("Failed to dispatch outbox event %s", outbox_event.pk)
        else:
            outbox_event.last_error = "" if delivered else "Channel layer unavailable"

        if delivered:
            outbox_event.delivered_at = attempted_at
        else:
            retry_delay = min(2**outbox_event.attempts, 300)
            outbox_event.next_attempt_at = attempted_at + timedelta(seconds=retry_delay)
        outbox_event.save(
            update_fields=[
                "attempts",
                "last_error",
                "delivered_at",
                "next_attempt_at",
            ]
        )
        return delivered


def dispatch_pending_outbox_events(*, batch_size: int = 100) -> tuple[int, int]:
    event_ids = list(
        OutboxEvent.objects.filter(
            delivered_at__isnull=True,
            next_attempt_at__lte=timezone.now(),
        )
        .order_by("created_at")
        .values_list("pk", flat=True)[:batch_size]
    )
    delivered = failed = 0
    for event_id in event_ids:
        if dispatch_outbox_event(event_id):
            delivered += 1
        else:
            failed += 1
    return delivered, failed


@transaction.atomic
def create_notification(
    *, user, title: str, message: str, idempotency_key: str | None = None
) -> Notification:
    idempotency_key = (idempotency_key or "").strip()
    if idempotency_key and len(idempotency_key) > 100:
        raise ValueError("idempotency_key must be 100 characters or fewer")

    defaults = {"title": title, "message": message}
    if idempotency_key:
        notification, created = Notification.objects.get_or_create(
            user=user,
            idempotency_key=idempotency_key,
            defaults=defaults,
        )
    else:
        notification = Notification.objects.create(
            user=user,
            title=title,
            message=message,
        )
        created = True

    if not created:
        return notification

    outbox_event = OutboxEvent.objects.create(
        notification=notification,
        recipient_id=str(user.pk),
        payload={
            "id": str(notification.pk),
            "title": notification.title,
            "message": notification.message,
            "read": False,
        },
    )
    transaction.on_commit(lambda: dispatch_outbox_event(outbox_event.pk))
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
