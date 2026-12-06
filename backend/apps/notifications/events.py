import logging

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

logger = logging.getLogger(__name__)


def publish_notification_created(
    *, event_id: str, occurred_at: str, user_id: str, data: dict
) -> bool:
    channel_layer = get_channel_layer()
    if channel_layer is None:
        logger.error(
            "Notification event could not be sent: no channel layer configured"
        )
        return False

    event = {
        "type": "notification.created",
        "version": 1,
        "event_id": event_id,
        "occurred_at": occurred_at,
        "data": data,
    }
    try:
        async_to_sync(channel_layer.group_send)(f"notifications_user_{user_id}", event)
    except Exception:
        logger.exception("Failed to publish notification event %s", event_id)
        return False
    return True
