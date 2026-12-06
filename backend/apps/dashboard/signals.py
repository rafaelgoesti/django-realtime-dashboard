from django.contrib.auth import get_user_model
from django.db.models.signals import post_delete, post_save

from apps.dashboard.services.metrics import schedule_metrics_update as schedule_snapshot


def user_saved(sender, created, update_fields=None, **kwargs) -> None:
    if not created and update_fields is not None:
        relevant_fields = {"is_active", "is_staff"}
        if not relevant_fields.intersection(update_fields):
            return
    schedule_snapshot()


def user_deleted(sender, **kwargs) -> None:
    schedule_snapshot()


user_model = get_user_model()
post_save.connect(
    user_saved,
    sender=user_model,
    dispatch_uid="dashboard.publish_metrics_after_user_save",
)
post_delete.connect(
    user_deleted,
    sender=user_model,
    dispatch_uid="dashboard.publish_metrics_after_user_delete",
)
