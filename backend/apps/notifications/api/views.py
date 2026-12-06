from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.generics import ListAPIView
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.permissions import IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.api.serializers import (
    NotificationCreateSerializer,
    NotificationSerializer,
)
from apps.notifications.models import Notification
from apps.notifications.selectors import get_user_notifications
from apps.notifications.services.notifications import (
    create_notification,
    mark_notification_as_read,
)


class NotificationPagination(LimitOffsetPagination):
    default_limit = 20
    max_limit = 100


@extend_schema_view(
    post=extend_schema(
        request=NotificationCreateSerializer,
        responses={201: NotificationSerializer},
    )
)
class NotificationListView(ListAPIView):
    permission_classes = [IsAuthenticated]
    pagination_class = NotificationPagination
    serializer_class = NotificationSerializer

    def get_permissions(self):
        permission_class = (
            IsAdminUser if self.request.method == "POST" else IsAuthenticated
        )
        return [permission_class()]

    def get_queryset(self):
        return get_user_notifications(self.request.user)

    def post(self, request):
        serializer = NotificationCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        notification = create_notification(
            user=request.user,
            title=serializer.validated_data["title"],
            message=serializer.validated_data["message"],
            idempotency_key=serializer.validated_data.get("idempotency_key"),
        )
        return Response(
            NotificationSerializer(notification).data,
            status=status.HTTP_201_CREATED,
        )


class NotificationReadView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(request=None, responses=NotificationSerializer)
    def post(self, request, notification_id):
        try:
            notification = mark_notification_as_read(
                user=request.user,
                notification_id=notification_id,
            )
        except Notification.DoesNotExist:
            raise NotFound("Notificação não encontrada.") from None
        return Response(NotificationSerializer(notification).data)
