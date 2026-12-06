from rest_framework import serializers

from apps.notifications.models import Notification


class NotificationCreateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120)
    message = serializers.CharField()
    idempotency_key = serializers.CharField(
        max_length=100, required=False, allow_blank=True
    )


class NotificationSerializer(serializers.ModelSerializer):
    read = serializers.BooleanField(source="is_read", read_only=True)

    class Meta:
        model = Notification
        fields = ["id", "title", "message", "read", "created_at"]
