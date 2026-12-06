import logging

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer

logger = logging.getLogger(__name__)


def publish_activity_created(activity) -> bool:
    channel_layer = get_channel_layer()
    if channel_layer is None:
        logger.error("Activity event could not be sent: no channel layer configured")
        return False

    event = {
        "type": "activity.created",
        "version": 1,
        "event_id": str(activity.pk),
        "occurred_at": activity.created_at.isoformat(),
        "data": {
            "id": activity.pk,
            "action": activity.action,
            "description": activity.description,
            "metadata": activity.metadata,
            "created_at": activity.created_at.isoformat(),
        },
    }
    try:
        async_to_sync(channel_layer.group_send)(
            f"activity_user_{activity.user_id}", event
        )
    except Exception:
        logger.exception("Failed to publish activity event %s", activity.pk)
        return False
    return True
