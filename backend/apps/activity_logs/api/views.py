from rest_framework.generics import ListAPIView
from rest_framework.pagination import LimitOffsetPagination
from rest_framework.permissions import IsAuthenticated

from apps.activity_logs.api.serializers import ActivityLogSerializer
from apps.activity_logs.selectors.activities import get_user_activity_logs


class ActivityLogPagination(LimitOffsetPagination):
    default_limit = 20
    max_limit = 100


class ActivityLogListView(ListAPIView):
    permission_classes = [IsAuthenticated]
    pagination_class = ActivityLogPagination
    serializer_class = ActivityLogSerializer

    def get_queryset(self):
        return get_user_activity_logs(self.request.user)
