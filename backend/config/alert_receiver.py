import json
import logging
from pathlib import Path
from secrets import compare_digest

from django.conf import settings
from django.contrib.auth import get_user_model
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from apps.notifications.services.notifications import create_notification

logger = logging.getLogger(__name__)


def _read_alert_token() -> str:
    token_file = getattr(settings, "ALERT_WEBHOOK_TOKEN_FILE", "")
    if not token_file:
        return ""
    try:
        return Path(token_file).read_text(encoding="utf-8").strip()
    except OSError:
        logger.error("Prometheus alert token file is unavailable")
        return ""


@csrf_exempt
@require_POST
def receive_alerts(request):
    expected_token = _read_alert_token()
    supplied_token = request.headers.get("Authorization", "")
    if not expected_token or not compare_digest(
        supplied_token, f"Bearer {expected_token}"
    ):
        return JsonResponse({"detail": "Não autorizado."}, status=401)

    try:
        payload = json.loads(request.body)
        alerts = payload["alerts"]
        if not isinstance(alerts, list):
            raise ValueError("alerts must be a list")
    except (json.JSONDecodeError, KeyError, TypeError, ValueError):
        return JsonResponse({"detail": "Payload inválido."}, status=400)

    recipients = get_user_model().objects.filter(is_active=True, is_staff=True)
    processed = 0
    for alert in alerts:
        if not isinstance(alert, dict):
            continue
        labels = alert.get("labels") or {}
        annotations = alert.get("annotations") or {}
        fingerprint = str(
            alert.get("fingerprint") or labels.get("alertname") or "unknown"
        )
        state = alert.get("status", "firing")
        summary = str(annotations.get("summary") or labels.get("alertname") or "Alerta")
        description = str(annotations.get("description") or "")
        severity = str(labels.get("severity") or "não definida")
        prefix = "Resolvido" if state == "resolved" else "Alerta"
        title = f"{prefix}: {summary}"[:120]
        message = f"Severidade: {severity}. {description}".strip()

        for recipient in recipients.iterator():
            create_notification(
                user=recipient,
                title=title,
                message=message,
                idempotency_key=f"prometheus:{fingerprint}:{state}",
            )
            processed += 1

    return JsonResponse({"notifications_processed": processed}, status=202)
