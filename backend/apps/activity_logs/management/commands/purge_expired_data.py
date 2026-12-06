import logging
import os
import time
from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.activity_logs.models import ActivityLog
from apps.notifications.models import Notification, OutboxEvent

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Remove dados expirados conforme a política de retenção configurada."

    def add_arguments(self, parser):
        parser.add_argument("--loop", action="store_true")
        parser.add_argument("--interval", type=int, default=86_400)
        parser.add_argument(
            "--days", type=int, default=int(os.getenv("DATA_RETENTION_DAYS", "365"))
        )
        parser.add_argument(
            "--outbox-days",
            type=int,
            default=int(os.getenv("OUTBOX_RETENTION_DAYS", "30")),
        )

    def handle(self, *args, **options):
        if options["days"] < 1 or options["outbox_days"] < 1:
            raise CommandError("Os períodos de retenção devem ser maiores que zero.")
        if options["interval"] < 60:
            raise CommandError("O intervalo mínimo entre execuções é de 60 segundos.")

        while True:
            deleted = self.purge(options["days"], options["outbox_days"])
            logger.info("Expired records removed", extra={"deleted_records": deleted})
            if not options["loop"]:
                self.stdout.write(f"Registros removidos: {deleted}")
                return
            time.sleep(options["interval"])

    @transaction.atomic
    def purge(self, retention_days: int, outbox_days: int) -> int:
        now = timezone.now()
        activity_cutoff = now - timedelta(days=retention_days)
        outbox_cutoff = now - timedelta(days=outbox_days)

        activity_deleted, _ = ActivityLog.objects.filter(
            created_at__lt=activity_cutoff
        ).delete()
        notifications_deleted, _ = Notification.objects.filter(
            read_at__isnull=False, read_at__lt=activity_cutoff
        ).delete()
        outbox_deleted, _ = OutboxEvent.objects.filter(
            delivered_at__isnull=False, created_at__lt=outbox_cutoff
        ).delete()
        return activity_deleted + notifications_deleted + outbox_deleted
