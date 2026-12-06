from apps.dashboard.routing import websocket_urlpatterns as dashboard_routes
from apps.notifications.routing import websocket_urlpatterns as notification_routes

websocket_urlpatterns = [*dashboard_routes, *notification_routes]
