from django.db import transaction

from apps.dashboard.events import publish_metrics_update
from apps.dashboard.selectors.metrics import get_dashboard_metrics


def schedule_metrics_update() -> None:
    """Publish the latest snapshot only after the current transaction commits."""
    transaction.on_commit(lambda: publish_metrics_update(get_dashboard_metrics()))
