import logging
from uuid import uuid4

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.contrib.auth import get_user_model
from django.utils import timezone

from apps.dashboard.selectors.metrics import get_dashboard_metrics

logger = logging.getLogger(__name__)


def publish_metrics_update() -> None:
    """Send fresh metrics to each active staff user's private group."""
    channel_layer = get_channel_layer()
    if channel_layer is None:
        logger.error(
            "Dashboard metrics event could not be sent: no channel layer configured"
        )
        return

    event = {
        "type": "metrics.updated",
        "version": 1,
        "event_id": str(uuid4()),
        "occurred_at": timezone.now().isoformat(),
        "data": get_dashboard_metrics(),
    }
    staff_ids = (
        get_user_model()
        .objects.filter(is_active=True, is_staff=True)
        .values_list("pk", flat=True)
    )

    for user_id in staff_ids.iterator():
        try:
            async_to_sync(channel_layer.group_send)(f"dashboard_user_{user_id}", event)
        except Exception:
            logger.exception("Failed to publish dashboard metrics for user %s", user_id)
