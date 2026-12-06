from django.db import transaction

from apps.activity_logs.events import publish_activity_created
from apps.activity_logs.models import ActivityLog


def record_activity(
    *,
    user,
    action: str,
    description: str,
    metadata: dict | None = None,
) -> ActivityLog:
    activity = ActivityLog.objects.create(
        user=user,
        action=action,
        description=description,
        metadata=metadata or {},
    )
    if user is not None:
        transaction.on_commit(lambda: publish_activity_created(activity))
    return activity
