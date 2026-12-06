from django.contrib.auth import get_user_model
from django.db.models import Count, Q


def get_dashboard_metrics() -> dict[str, int]:
    """Return the current user counts used by the dashboard."""
    user_model = get_user_model()
    return user_model.objects.aggregate(
        total_users=Count("pk"),
        active_users=Count("pk", filter=Q(is_active=True)),
    )
