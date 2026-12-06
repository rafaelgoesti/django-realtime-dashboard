from uuid import uuid4

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.utils import timezone

from apps.dashboard.selectors.metrics import get_dashboard_metrics


class DashboardConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        user = self.scope["user"]
        if not user.is_authenticated or not user.is_staff:
            await self.close(code=4401)
            return

        self.group_name = f"dashboard_user_{user.pk}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
        metrics = await database_sync_to_async(get_dashboard_metrics)()
        await self.send_json(
            {
                "event": "metrics.updated",
                "version": 1,
                "event_id": str(uuid4()),
                "occurred_at": timezone.now().isoformat(),
                "data": metrics,
            }
        )

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def metrics_updated(self, event):
        await self.send_json(
            {
                "event": "metrics.updated",
                "version": event["version"],
                "event_id": event["event_id"],
                "occurred_at": event["occurred_at"],
                "data": event["data"],
            }
        )
