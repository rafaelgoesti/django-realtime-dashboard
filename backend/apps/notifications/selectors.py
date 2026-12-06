from django.contrib.auth import get_user_model
from django.db.models import QuerySet

from apps.notifications.models import Notification


def get_user_notifications(user: get_user_model()) -> QuerySet[Notification]:
    return Notification.objects.filter(user=user)
