from django.contrib.auth import get_user_model
from rest_framework import serializers


class SessionUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = get_user_model()
        fields = ["id", "username", "is_staff"]
        read_only_fields = fields
