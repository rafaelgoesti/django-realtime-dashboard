from apps.activity_logs.models import ActivityLog


def record_activity(
    *,
    user,
    action: str,
    description: str,
    metadata: dict | None = None,
) -> ActivityLog:
    return ActivityLog.objects.create(
        user=user,
        action=action,
        description=description,
        metadata=metadata or {},
    )
