import uuid

from django.db import models
from django.utils import timezone

from apps.notifications.models.notification import Notification


class OutboxEvent(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    notification = models.OneToOneField(
        Notification,
        on_delete=models.CASCADE,
        related_name="outbox_event",
    )
    recipient_id = models.CharField(max_length=64)
    payload = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)
    next_attempt_at = models.DateTimeField(default=timezone.now)
    delivered_at = models.DateTimeField(null=True, blank=True)
    attempts = models.PositiveIntegerField(default=0)
    last_error = models.TextField(blank=True)

    class Meta:
        ordering = ["created_at"]
        indexes = [
            models.Index(fields=["delivered_at", "next_attempt_at", "created_at"])
        ]

    def __str__(self) -> str:
        return f"notification.created:{self.notification_id}"
