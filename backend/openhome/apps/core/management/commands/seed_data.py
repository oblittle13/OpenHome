from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from django.utils import timezone
from datetime import timedelta
from decimal import Decimal
import random

from openhome.apps.households.models import Household, HouseholdMembership
from openhome.apps.tasks.models import Task, TaskComment, RecurringRule
from openhome.apps.calendar.models import CalendarEvent
from openhome.apps.budget.models import BudgetCategory
from openhome.apps.receipts.models import Receipt, ReceiptLineItem, ReceiptCategoryAllocation
from openhome.apps.notifications.models import Notification

User = get_user_model()


class Command(BaseCommand):
    help = "Seed the database with sample data for development and testing"

    def handle(self, *args, **options):
        self.stdout.write("Seeding database...")

        user1, _ = User.objects.get_or_create(username="alice", defaults={"email": "alice@example.com", "first_name": "Alice", "last_name": "Johnson"})
        user1.set_password("password123")
        user1.save()

        user2, _ = User.objects.get_or_create(username="bob", defaults={"email": "bob@example.com", "first_name": "Bob", "last_name": "Smith"})
        user2.set_password("password123")
        user2.save()

        user3, _ = User.objects.get_or_create(username="carol", defaults={"email": "carol@example.com", "first_name": "Carol", "last_name": "Williams"})
        user3.set_password("password123")
        user3.save()

        self.stdout.write(f"  Created {User.objects.count()} users")

        household, created = Household.objects.get_or_create(name="Smith-Johnson Home", defaults={"description": "The shared household for the Smith and Johnson families", "color": "#6366F1", "created_by": user1})
        if created:
            HouseholdMembership.objects.create(household=household, user=user1, role=HouseholdMembership.RoleChoices.OWNER)
            HouseholdMembership.objects.create(household=household, user=user2, role=HouseholdMembership.RoleChoices.ADMIN)
            HouseholdMembership.objects.create(household=household, user=user3, role=HouseholdMembership.RoleChoices.MEMBER)

        household2, created2 = Household.objects.get_or_create(name="Weekend Chores", defaults={"description": "Shared chores and tasks for the weekend crew", "color": "#10B981", "created_by": user2})
        if created2:
            HouseholdMembership.objects.create(household=household2, user=user2, role=HouseholdMembership.RoleChoices.OWNER)
            HouseholdMembership.objects.create(household=household2, user=user3, role=HouseholdMembership.RoleChoices.MEMBER)

        self.stdout.write(f"  Created {Household.objects.count()} households")

        now = timezone.now()
        tasks_data = [
            {"title": "Grocery shopping", "status": Task.StatusChoices.TODO, "priority": Task.PriorityChoices.MEDIUM, "due_date": now + timedelta(days=1), "assigned_to": user1},
            {"title": "Clean the kitchen", "status": Task.StatusChoices.IN_PROGRESS, "priority": Task.PriorityChoices.HIGH, "due_date": now + timedelta(hours=6), "assigned_to": user2},
            {"title": "Pay utility bills", "status": Task.StatusChoices.BACKLOG, "priority": Task.PriorityChoices.HIGH, "due_date": now + timedelta(days=3), "assigned_to": user1},
            {"title": "Mow the lawn", "status": Task.StatusChoices.TODO, "priority": Task.PriorityChoices.MEDIUM, "due_date": now + timedelta(days=2), "assigned_to": user2},
            {"title": "Take car for oil change", "status": Task.StatusChoices.BACKLOG, "priority": Task.PriorityChoices.LOW, "due_date": now + timedelta(days=7)},
            {"title": "Call the dentist", "status": Task.StatusChoices.BACKLOG, "priority": Task.PriorityChoices.MEDIUM, "due_date": now + timedelta(days=5)},
            {"title": "Fix the leaky faucet", "status": Task.StatusChoices.BLOCKED, "priority": Task.PriorityChoices.LOW, "due_date": now + timedelta(days=14)},
            {"title": "Set up smart thermostat", "status": Task.StatusChoices.DONE, "priority": Task.PriorityChoices.MEDIUM, "due_date": now - timedelta(days=1), "completed_at": now - timedelta(hours=2)},
            {"title": "Organize garage", "status": Task.StatusChoices.TODO, "priority": Task.PriorityChoices.LOW, "due_date": now + timedelta(days=10)},
            {"title": "Return library books", "status": Task.StatusChoices.TODO, "priority": Task.PriorityChoices.MEDIUM, "due_date": now + timedelta(hours=4), "assigned_to": user3},
            {"title": "Schedule family meeting", "status": Task.StatusChoices.DONE, "priority": Task.PriorityChoices.MEDIUM, "due_date": now - timedelta(days=2), "completed_at": now - timedelta(days=2)},
            {"title": "Overdue: File taxes extension", "status": Task.StatusChoices.TODO, "priority": Task.PriorityChoices.URGENT, "due_date": now - timedelta(days=3), "assigned_to": user1},
        ]

        for tdata in tasks_data:
            due = tdata.pop("due_date")
            task, created = Task.objects.get_or_create(household=household, title=tdata["title"], defaults={**tdata, "due_date": due, "created_by": user1, "household": household})
            if created:
                pass

        self.stdout.write(f"  Created {Task.objects.count()} tasks")

        for task in Task.objects.filter(household=household)[:5]:
            TaskComment.objects.get_or_create(task=task, author=random.choice([user1, user2, user3]), defaults={"content": "Good progress on this task! Keep it up."})

        rule1 = RecurringRule.objects.get_or_create(
            household=household, title="Weekly trash cleanup", defaults={"frequency": RecurringRule.FrequencyChoices.WEEKLY, "start_date": now, "priority": Task.PriorityChoices.MEDIUM, "assigned_to": user2, "created_by": user1}
        )[0]

        rule2 = RecurringRule.objects.get_or_create(
            household=household, title="Monthly budget review", defaults={"frequency": RecurringRule.FrequencyChoices.MONTHLY, "start_date": now.replace(day=1), "priority": Task.PriorityChoices.HIGH, "assigned_to": user1, "created_by": user1}
        )[0]

        self.stdout.write(f"  Created {RecurringRule.objects.count()} recurring rules")

        events_data = [
            {"title": "Family dinner", "start_time": now + timedelta(days=1, hours=18), "end_time": now + timedelta(days=1, hours=20), "color": "#F59E0B", "assigned_to": user1},
            {"title": "Weekend cleanup", "start_time": now + timedelta(days=2, hours=9), "end_time": now + timedelta(days=2, hours=12), "color": "#6366F1"},
            {"title": "Grocery run", "start_time": now + timedelta(days=1, hours=16), "end_time": now + timedelta(days=1, hours=17, minutes=30), "color": "#10B981", "assigned_to": user2},
            {"title": "Laundry day", "start_time": now + timedelta(days=3, hours=10), "end_time": now + timedelta(days=3, hours=16), "color": "#EC4899"},
            {"title": "All-day planning session", "start_time": now + timedelta(days=5), "end_time": now + timedelta(days=5, hours=20), "is_all_day": True, "color": "#8B5CF6"},
        ]

        for edata in events_data:
            CalendarEvent.objects.get_or_create(household=household, title=edata["title"], defaults={**edata, "created_by": user1})

        self.stdout.write(f"  Created {CalendarEvent.objects.count()} calendar events")

        categories_data = [
            {"name": "Groceries", "monthly_limit": Decimal("600.00"), "color": "#22C55E", "description": "Food and household supplies"},
            {"name": "Utilities", "monthly_limit": Decimal("200.00"), "color": "#3B82F6", "description": "Electric, gas, water, internet"},
            {"name": "Transportation", "monthly_limit": Decimal("300.00"), "color": "#F59E0B", "description": "Gas, car maintenance, public transit"},
            {"name": "Entertainment", "monthly_limit": Decimal("150.00"), "color": "#EC4899", "description": "Movies, subscriptions, hobbies"},
            {"name": "Home Maintenance", "monthly_limit": Decimal("250.00"), "color": "#6366F1", "description": "Repairs, improvements, supplies"},
            {"name": "Healthcare", "monthly_limit": Decimal("100.00"), "color": "#EF4444", "description": "Medical, dental, pharmacy"},
        ]

        for cdata in categories_data:
            BudgetCategory.objects.get_or_create(household=household, name=cdata["name"], defaults={**cdata, "household": household})

        self.stdout.write(f"  Created {BudgetCategory.objects.count()} budget categories")

        receipt1, _ = Receipt.objects.get_or_create(household=household, merchant="Whole Foods", defaults={"purchase_date": (now - timedelta(days=5)).date(), "total_amount": Decimal("127.43"), "tax_amount": Decimal("10.23"), "tip_amount": Decimal("0.00"), "paid_by": user1})
        if receipt1.line_items.count() == 0:
            items = [
                {"name": "Organic milk", "quantity": Decimal("2"), "unit_price": Decimal("6.99")},
                {"name": "Whole wheat bread", "quantity": Decimal("1"), "unit_price": Decimal("4.50")},
                {"name": "Free range eggs", "quantity": Decimal("2"), "unit_price": Decimal("5.99")},
                {"name": "Chicken breast", "quantity": Decimal("3"), "unit_price": Decimal("8.99")},
                {"name": "Mixed vegetables", "quantity": Decimal("2"), "unit_price": Decimal("3.99")},
            ]
            for item in items:
                ReceiptLineItem.objects.create(receipt=receipt1, **item)

            grocery_cat = BudgetCategory.objects.filter(household=household, name="Groceries").first()
            if grocery_cat:
                alloc = ReceiptCategoryAllocation.objects.create(receipt=receipt1, category=grocery_cat, amount=Decimal("127.43"))

        receipt2, _ = Receipt.objects.get_or_create(household=household, merchant="Home Depot", defaults={"purchase_date": (now - timedelta(days=2)).date(), "total_amount": Decimal("89.97"), "tax_amount": Decimal("6.97"), "paid_by": user2})
        if receipt2.line_items.count() == 0:
            items = [
                {"name": "LED light bulbs (4-pack)", "quantity": Decimal("2"), "unit_price": Decimal("14.99")},
                {"name": "Paint rollers set", "quantity": Decimal("1"), "unit_price": Decimal("19.99")},
                {"name": "Drop cloth", "quantity": Decimal("1"), "unit_price": Decimal("12.99")},
                {"name": "Paint brushes (6-pack)", "quantity": Decimal("1"), "unit_price": Decimal("11.99")},
            ]
            for item in items:
                ReceiptLineItem.objects.create(receipt=receipt2, **item)

            home_cat = BudgetCategory.objects.filter(household=household, name="Home Maintenance").first()
            if home_cat:
                ReceiptCategoryAllocation.objects.create(receipt=receipt2, category=home_cat, amount=Decimal("89.97"))

        receipt3, _ = Receipt.objects.get_or_create(household=household, merchant="Shell Gas Station", defaults={"purchase_date": (now - timedelta(days=1)).date(), "total_amount": Decimal("62.50"), "paid_by": user3})
        if receipt3.line_items.count() == 0:
            ReceiptLineItem.objects.create(receipt=receipt3, name="Premium gasoline", quantity=Decimal("12.5"), unit_price=Decimal("5.00"))
            trans_cat = BudgetCategory.objects.filter(household=household, name="Transportation").first()
            if trans_cat:
                ReceiptCategoryAllocation.objects.create(receipt=receipt3, category=trans_cat, amount=Decimal("62.50"))

        self.stdout.write(f"  Created {Receipt.objects.count()} receipts")

        notifications_data = [
            {"notification_type": Notification.TypeChoices.TASK_ASSIGNED, "title": "New task assigned: Clean the kitchen", "message": "Bob assigned you the task 'Clean the kitchen'.", "is_read": False, "recipient": user1},
            {"notification_type": Notification.TypeChoices.TASK_DUE_SOON, "title": "Task due soon: Take car for oil change", "message": "Don't forget! 'Take car for oil change' is due tomorrow.", "is_read": False, "recipient": user1},
            {"notification_type": Notification.TypeChoices.REMINDER_SENT, "title": "Reminder from Carol", "message": "Don't forget to pick up the kids from soccer practice!", "is_read": True, "recipient": user2, "sender": user3},
            {"notification_type": Notification.TypeChoices.EVENT_ASSIGNED, "title": "New event: Grocery run", "message": "You have been assigned to 'Grocery run'.", "is_read": False, "recipient": user2},
            {"notification_type": Notification.TypeChoices.RECEIPT_ADDED, "title": "New receipt from Alice", "message": "Alice added a receipt for $127.43 at Whole Foods.", "is_read": False, "recipient": user2, "sender": user1},
            {"notification_type": Notification.TypeChoices.BUDGET_EXCEEDED, "title": "Budget exceeded: Entertainment", "message": "The Entertainment budget has been exceeded.", "is_read": False, "recipient": user1},
        ]

        for ndata in notifications_data:
            Notification.objects.get_or_create(household=household, recipient=ndata["recipient"], notification_type=ndata["notification_type"], defaults=ndata)

        self.stdout.write(f"  Created {Notification.objects.count()} notifications")

        self.stdout.write(self.style.SUCCESS("\nSeeding complete!"))
        self.stdout.write("\nTest users created:")
        self.stdout.write("  alice / password123 (Owner)")
        self.stdout.write("  bob / password123 (Admin)")
        self.stdout.write("  carol / password123 (Member)")
        self.stdout.write("\nHouseholds:")
        self.stdout.write("  - Smith-Johnson Home")
        self.stdout.write("  - Weekend Chores")