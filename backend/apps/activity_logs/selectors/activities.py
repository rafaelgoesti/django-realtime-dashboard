from django.db.models import QuerySet

from apps.activity_logs.models import ActivityLog


def get_user_activity_logs(user) -> QuerySet[ActivityLog]:
    return ActivityLog.objects.filter(user=user)
