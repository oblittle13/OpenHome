from django.core.management.base import BaseCommand
from openhome.apps.notifications.services import NotificationService
from openhome.apps.tasks.services import RecurringTaskService
from openhome.apps.notifications.models import Reminder
from django.utils import timezone


class Command(BaseCommand):
    help = "Process scheduled notifications, reminders, and recurring tasks"

    def add_arguments(self, parser):
        parser.add_argument("--reminders", action="store_true", help="Process scheduled reminders")
        parser.add_argument("--due-soon", action="store_true", help="Send due soon notifications")
        parser.add_argument("--overdue", action="store_true", help="Send overdue notifications")
        parser.add_argument("--recurring", action="store_true", help="Generate recurring task instances")
        parser.add_argument("--all", action="store_true", help="Run all processors")
        parser.add_argument("--days-ahead", type=int, default=30, help="Days ahead to generate recurring tasks (default: 30)")

    def handle(self, *args, **options):
        if options["all"] or options["reminders"]:
            self.process_reminders()
        if options["all"] or options["due_soon"]:
            self.process_due_soon()
        if options["all"] or options["overdue"]:
            self.process_overdue()
        if options["all"] or options["recurring"]:
            self.process_recurring(options["days_ahead"])

        if not any([options["reminders"], options["due_soon"], options["overdue"], options["recurring"], options["all"]]):
            self.process_reminders()
            self.process_due_soon()
            self.process_overdue()
            self.process_recurring(options["days_ahead"])

    def process_reminders(self):
        self.stdout.write("Processing scheduled reminders...")
        pending = Reminder.objects.filter(status=Reminder.StatusChoices.PENDING, scheduled_for__lte=timezone.now())
        for reminder in pending:
            try:
                reminder.send()
                self.stdout.write(self.style.SUCCESS(f"  Sent reminder {reminder.id}: {reminder.message[:50]}"))
            except Exception as e:
                self.stdout.write(self.style.ERROR(f"  Failed reminder {reminder.id}: {e}"))
                reminder.status = Reminder.StatusChoices.FAILED
                reminder.save()

    def process_due_soon(self):
        self.stdout.write("Sending due soon notifications...")
        notifications = NotificationService.send_due_soon_notifications()
        self.stdout.write(self.style.SUCCESS(f"  Created {len(notifications)} due soon notifications"))

    def process_overdue(self):
        self.stdout.write("Sending overdue notifications...")
        notifications = NotificationService.send_overdue_notifications()
        self.stdout.write(self.style.SUCCESS(f"  Created {len(notifications)} overdue notifications"))

    def process_recurring(self, days_ahead):
        self.stdout.write(f"Generating recurring task instances ({days_ahead} days ahead)...")
        total = RecurringTaskService.generate_all_active_instances(days_ahead=days_ahead)
        self.stdout.write(self.style.SUCCESS(f"  Generated {total} recurring task instances"))