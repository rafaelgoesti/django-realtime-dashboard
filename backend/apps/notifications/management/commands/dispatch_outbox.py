import time

from django.core.management.base import BaseCommand

from apps.notifications.services.notifications import dispatch_pending_outbox_events


class Command(BaseCommand):
    help = "Dispatch pending notification events from the transactional outbox."

    def add_arguments(self, parser):
        parser.add_argument("--loop", action="store_true")
        parser.add_argument("--interval", type=float, default=2.0)
        parser.add_argument("--batch-size", type=int, default=100)

    def handle(self, *args, **options):
        while True:
            delivered, failed = dispatch_pending_outbox_events(
                batch_size=options["batch_size"]
            )
            if delivered or failed:
                self.stdout.write(f"Outbox: {delivered} delivered, {failed} pending.")

            if not options["loop"]:
                break
            time.sleep(max(options["interval"], 0.1))
