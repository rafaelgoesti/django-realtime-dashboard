import logging
from uuid import uuid4

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.utils import timezone

logger = logging.getLogger(__name__)


def publish_notification_created(
    *, notification_id: str, user_id, title: str, message: str
) -> None:
    channel_layer = get_channel_layer()
    if channel_layer is None:
        logger.error(
            "Notification event could not be sent: no channel layer configured"
        )
        return

    event = {
        "type": "notification.created",
        "version": 1,
        "event_id": str(uuid4()),
        "occurred_at": timezone.now().isoformat(),
        "data": {
            "id": notification_id,
            "title": title,
            "message": message,
            "read": False,
        },
    }
    try:
        async_to_sync(channel_layer.group_send)(f"notifications_user_{user_id}", event)
    except Exception:
        logger.exception("Failed to publish notification %s", notification_id)
