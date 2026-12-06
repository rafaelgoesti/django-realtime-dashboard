from rest_framework.exceptions import NotFound
from rest_framework.generics import ListAPIView
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.api.serializers import NotificationSerializer
from apps.notifications.models import Notification
from apps.notifications.selectors import get_user_notifications
from apps.notifications.services.notifications import mark_notification_as_read


class NotificationPagination(LimitOffsetPagination):
    default_limit = 20
    max_limit = 100


class NotificationListView(ListAPIView):
    permission_classes = [IsAuthenticated]
    pagination_class = NotificationPagination
    serializer_class = NotificationSerializer

    def get_queryset(self):
        return get_user_notifications(self.request.user)


class NotificationReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, notification_id):
        try:
            notification = mark_notification_as_read(
                user=request.user,
                notification_id=notification_id,
            )
        except Notification.DoesNotExist:
            raise NotFound("Notificação não encontrada.") from None
        return Response(NotificationSerializer(notification).data)
