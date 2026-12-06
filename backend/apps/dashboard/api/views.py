from drf_spectacular.utils import extend_schema
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.dashboard.api.serializers import DashboardMetricsSerializer
from apps.dashboard.selectors.metrics import get_dashboard_metrics


class DashboardMetricsView(APIView):
    permission_classes = [IsAdminUser]

    @extend_schema(responses=DashboardMetricsSerializer)
    def get(self, request):
        serializer = DashboardMetricsSerializer(get_dashboard_metrics())
        return Response(serializer.data)
