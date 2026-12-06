from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models.signals import post_delete, post_save

from apps.dashboard.events import publish_metrics_update


def schedule_metrics_update(sender, created, update_fields=None, **kwargs) -> None:
    if not created and update_fields is not None:
        relevant_fields = {"is_active", "is_staff"}
        if not relevant_fields.intersection(update_fields):
            return
    transaction.on_commit(publish_metrics_update)


def schedule_metrics_update_after_delete(sender, **kwargs) -> None:
    transaction.on_commit(publish_metrics_update)


user_model = get_user_model()
post_save.connect(
    schedule_metrics_update,
    sender=user_model,
    dispatch_uid="dashboard.publish_metrics_after_user_save",
)
post_delete.connect(
    schedule_metrics_update_after_delete,
    sender=user_model,
    dispatch_uid="dashboard.publish_metrics_after_user_delete",
)
