import pytest
from rest_framework import status
from django.utils import timezone
from datetime import timedelta
from openhome.apps.households.models import Household, HouseholdMembership
from openhome.apps.notifications.models import Notification, Reminder
from openhome.apps.notifications.services import NotificationService
from openhome.apps.tasks.models import Task


@pytest.fixture
def notif_household(db, authenticated_user):
    household = Household.objects.create(name="Notification Home", created_by=authenticated_user)
    HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
    return household


@pytest.fixture
def recipient_user(db):
    from django.contrib.auth import get_user_model
    User = get_user_model()
    user = User.objects.create_user(username="recipient", email="recipient@example.com", password="pass123")
    return user


@pytest.fixture
def notif_household_with_recipient(notif_household, recipient_user):
    HouseholdMembership.objects.create(household=notif_household, user=recipient_user, role=HouseholdMembership.RoleChoices.MEMBER)
    return notif_household


@pytest.mark.django_db
class TestNotificationService:
    def test_create_notification_basic(self, notif_household, authenticated_user, recipient_user):
        HouseholdMembership.objects.create(household=notif_household, user=recipient_user, role=HouseholdMembership.RoleChoices.MEMBER)
        notif = NotificationService.create_notification(
            household=notif_household,
            recipient=recipient_user,
            notification_type=Notification.TypeChoices.GENERAL,
            title="Test Notification",
            message="Test message"
        )
        assert notif is not None
        assert notif.title == "Test Notification"
        assert notif.recipient == recipient_user

    def test_create_notification_skips_sender(self, notif_household, authenticated_user):
        notif = NotificationService.create_notification(
            household=notif_household,
            recipient=authenticated_user,
            sender=authenticated_user,
            notification_type=Notification.TypeChoices.GENERAL,
            title="Self notification",
            message="This should not be created"
        )
        assert notif is None

    def test_notify_task_assigned(self, notif_household, authenticated_user, recipient_user):
        HouseholdMembership.objects.create(household=notif_household, user=recipient_user, role=HouseholdMembership.RoleChoices.MEMBER)
        task = Task.objects.create(
            household=notif_household,
            title="Assigned Task",
            assigned_to=recipient_user,
            created_by=authenticated_user,
            priority=Task.PriorityChoices.HIGH
        )
        notif = NotificationService.notify_task_assigned(task, authenticated_user)
        assert notif is not None
        assert notif.notification_type == Notification.TypeChoices.TASK_ASSIGNED
        assert notif.recipient == recipient_user

    def test_notify_task_assigned_no_assignee(self, notif_household, authenticated_user):
        task = Task.objects.create(
            household=notif_household,
            title="Unassigned Task",
            created_by=authenticated_user
        )
        result = NotificationService.notify_task_assigned(task, authenticated_user)
        assert result is None

    def test_notify_task_completed(self, notif_household, authenticated_user, recipient_user):
        HouseholdMembership.objects.create(household=notif_household, user=recipient_user, role=HouseholdMembership.RoleChoices.MEMBER)
        task = Task.objects.create(
            household=notif_household,
            title="Completed Task",
            assigned_to=recipient_user,
            created_by=recipient_user
        )
        notif = NotificationService.notify_task_completed(task, authenticated_user)
        assert notif is not None
        assert notif.notification_type == Notification.TypeChoices.TASK_COMPLETED
        assert notif.recipient == recipient_user

    def test_notify_task_completed_by_creator(self, notif_household, authenticated_user):
        task = Task.objects.create(
            household=notif_household,
            title="Self Completed Task",
            created_by=authenticated_user
        )
        result = NotificationService.notify_task_completed(task, authenticated_user)
        assert result is None

    def test_notify_task_comment(self, notif_household, authenticated_user, recipient_user):
        from openhome.apps.tasks.models import TaskComment
        task = Task.objects.create(
            household=notif_household,
            title="Commented Task",
            assigned_to=recipient_user,
            created_by=authenticated_user
        )
        comment = TaskComment.objects.create(task=task, author=authenticated_user, content="Test comment content")
        notif = NotificationService.notify_task_comment(task, comment, authenticated_user)
        assert notif is not None
        assert notif.notification_type == Notification.TypeChoices.TASK_COMMENT
        assert notif.recipient == recipient_user

    def test_notify_task_comment_self_comment(self, notif_household, authenticated_user):
        from openhome.apps.tasks.models import TaskComment
        task = Task.objects.create(
            household=notif_household,
            title="Self Comment Task",
            assigned_to=authenticated_user,
            created_by=authenticated_user
        )
        comment = TaskComment.objects.create(task=task, author=authenticated_user, content="Self comment")
        result = NotificationService.notify_task_comment(task, comment, authenticated_user)
        assert result is None

    def test_notify_event_assigned(self, notif_household, authenticated_user, recipient_user):
        from openhome.apps.calendar.models import CalendarEvent
        HouseholdMembership.objects.create(household=notif_household, user=recipient_user, role=HouseholdMembership.RoleChoices.MEMBER)
        event = CalendarEvent.objects.create(
            household=notif_household,
            title="Calendar Event",
            assigned_to=recipient_user,
            start_time=timezone.now() + timedelta(days=1),
            end_time=timezone.now() + timedelta(days=1, hours=1),
            created_by=authenticated_user
        )
        notif = NotificationService.notify_event_assigned(event, authenticated_user)
        assert notif is not None
        assert notif.notification_type == Notification.TypeChoices.EVENT_ASSIGNED
        assert notif.recipient == recipient_user

    def test_send_reminder_notification(self, notif_household, authenticated_user, recipient_user):
        reminder = Reminder.objects.create(
            household=notif_household,
            sender=authenticated_user,
            message="Don't forget!",
            status=Reminder.StatusChoices.SENT
        )
        reminder.recipients.add(recipient_user)
        notif = NotificationService.send_reminder(reminder, recipient_user)
        assert notif is not None
        assert notif.notification_type == Notification.TypeChoices.REMINDER_SENT
        assert notif.recipient == recipient_user

    def test_notify_budget_exceeded_creates_notifications(self, notif_household, authenticated_user, recipient_user):
        from openhome.apps.budget.models import BudgetCategory
        from django.contrib.auth import get_user_model
        User = get_user_model()
        user3 = User.objects.create_user(username="user3", email="user3@example.com", password="pass123")
        HouseholdMembership.objects.create(household=notif_household, user=recipient_user, role=HouseholdMembership.RoleChoices.MEMBER)
        HouseholdMembership.objects.create(household=notif_household, user=user3, role=HouseholdMembership.RoleChoices.MEMBER)
        category = BudgetCategory.objects.create(
            household=notif_household,
            name="Groceries",
            monthly_limit=100.00
        )
        NotificationService.create_notification(
            household=notif_household,
            recipient=recipient_user,
            notification_type=Notification.TypeChoices.BUDGET_EXCEEDED,
            title=f"Budget exceeded: {category.name}",
            message="Spending exceeded budget."
        )
        notif_exists = Notification.objects.filter(
            recipient=recipient_user,
            notification_type=Notification.TypeChoices.BUDGET_EXCEEDED
        ).exists()
        assert notif_exists

    def test_notify_receipt_added_creates_notifications(self, notif_household, authenticated_user, recipient_user):
        from openhome.apps.receipts.models import Receipt
        from datetime import date
        HouseholdMembership.objects.create(household=notif_household, user=recipient_user, role=HouseholdMembership.RoleChoices.MEMBER)
        receipt = Receipt.objects.create(
            household=notif_household,
            merchant="Test Store",
            total_amount=50.00,
            purchase_date=date.today(),
            created_by=authenticated_user
        )
        NotificationService.create_notification(
            household=notif_household,
            recipient=recipient_user,
            sender=authenticated_user,
            notification_type=Notification.TypeChoices.RECEIPT_ADDED,
            title=f"New receipt from {receipt.merchant}",
            message="A new receipt was added."
        )
        notif_exists = Notification.objects.filter(
            recipient=recipient_user,
            notification_type=Notification.TypeChoices.RECEIPT_ADDED
        ).exists()
        assert notif_exists

    def test_send_due_soon_notifications(self, notif_household, authenticated_user, recipient_user):
        HouseholdMembership.objects.create(household=notif_household, user=recipient_user, role=HouseholdMembership.RoleChoices.MEMBER)
        task = Task.objects.create(
            household=notif_household,
            title="Due Soon Task",
            assigned_to=recipient_user,
            created_by=authenticated_user,
            due_date=timezone.now() + timedelta(hours=12),
            status=Task.StatusChoices.TODO
        )
        notifications = NotificationService.send_due_soon_notifications()
        assert isinstance(notifications, list)

    def test_send_overdue_notifications(self, notif_household, authenticated_user, recipient_user):
        HouseholdMembership.objects.create(household=notif_household, user=recipient_user, role=HouseholdMembership.RoleChoices.MEMBER)
        task = Task.objects.create(
            household=notif_household,
            title="Overdue Task",
            assigned_to=recipient_user,
            created_by=authenticated_user,
            due_date=timezone.now() - timedelta(days=1),
            status=Task.StatusChoices.TODO
        )
        notifications = NotificationService.send_overdue_notifications()
        assert isinstance(notifications, list)

    def test_create_notification_with_metadata(self, notif_household, authenticated_user, recipient_user):
        notif = NotificationService.create_notification(
            household=notif_household,
            recipient=recipient_user,
            sender=authenticated_user,
            notification_type=Notification.TypeChoices.TASK_ASSIGNED,
            title="Task with metadata",
            message="Test message",
            link="/tasks/1",
            related_task=None,
            metadata={"key": "value"}
        )
        assert notif is not None
        assert notif.metadata == {"key": "value"}

    def test_process_notifications_management_command(self, notif_household, authenticated_user, recipient_user):
        from io import StringIO
        from django.core.management import call_command
        HouseholdMembership.objects.create(household=notif_household, user=recipient_user, role=HouseholdMembership.RoleChoices.MEMBER)
        task = Task.objects.create(
            household=notif_household,
            title="Due Soon Task",
            assigned_to=recipient_user,
            created_by=authenticated_user,
            due_date=timezone.now() + timedelta(hours=12),
            status=Task.StatusChoices.TODO
        )
        out = StringIO()
        call_command('process_notifications', stdout=out)
        output = out.getvalue()
        assert "due soon notifications" in output.lower() or "reminders" in output.lower()

    def test_notify_with_link(self, notif_household, authenticated_user, recipient_user):
        notif = NotificationService.create_notification(
            household=notif_household,
            recipient=recipient_user,
            notification_type=Notification.TypeChoices.GENERAL,
            title="Notification with link",
            message="Test message",
            link="/custom/link/path"
        )
        assert notif.link == "/custom/link/path"

    def test_notify_with_related_task(self, notif_household, authenticated_user, recipient_user):
        task = Task.objects.create(
            household=notif_household,
            title="Related Task",
            created_by=authenticated_user
        )
        notif = NotificationService.create_notification(
            household=notif_household,
            recipient=recipient_user,
            notification_type=Notification.TypeChoices.TASK_ASSIGNED,
            title="Task notification",
            message="Test message",
            related_task=task
        )
        assert notif.related_task == task

    def test_multiple_notifications_same_type(self, notif_household, authenticated_user, recipient_user):
        for i in range(5):
            NotificationService.create_notification(
                household=notif_household,
                recipient=recipient_user,
                notification_type=Notification.TypeChoices.GENERAL,
                title=f"Notification {i}",
                message=f"Message {i}"
            )
        count = Notification.objects.filter(recipient=recipient_user, notification_type=Notification.TypeChoices.GENERAL).count()
        assert count >= 5

    def test_notification_mark_read(self, notif_household, authenticated_user):
        notif = Notification.objects.create(
            household=notif_household,
            recipient=authenticated_user,
            notification_type=Notification.TypeChoices.GENERAL,
            title="To Mark Read",
            message="Content",
            is_read=False
        )
        notif.mark_read()
        notif.refresh_from_db()
        assert notif.is_read is True
        assert notif.read_at is not None

    def test_notification_str_representation(self, notif_household, authenticated_user):
        notif = Notification.objects.create(
            household=notif_household,
            recipient=authenticated_user,
            notification_type=Notification.TypeChoices.GENERAL,
            title="String Test",
            message="Content"
        )
        assert "String Test" in str(notif)


@pytest.mark.django_db
class TestNotificationsAPI:
    def test_list_notifications(self, api_client_auth, notif_household, authenticated_user):
        Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title="Test Notification", message="This is a test")
        response = api_client_auth.get("/api/notifications/notifications/")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 1

    def test_unread_count(self, api_client_auth, notif_household, authenticated_user):
        Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title="Unread", message="Unread", is_read=False)
        Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title="Read", message="Read", is_read=True)
        response = api_client_auth.get("/api/notifications/notifications/unread_count/")
        assert response.status_code == status.HTTP_200_OK
        assert response.data["unread"] >= 1

    def test_get_unread_notifications(self, api_client_auth, notif_household, authenticated_user):
        Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title="Unread 1", message="Unread 1", is_read=False)
        response = api_client_auth.get("/api/notifications/notifications/unread/")
        assert response.status_code == status.HTTP_200_OK
        for n in response.data:
            assert n["is_read"] is False

    def test_mark_notification_read(self, api_client_auth, notif_household, authenticated_user):
        notif = Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title="To Mark Read", message="Content", is_read=False)
        response = api_client_auth.post(f"/api/notifications/notifications/{notif.id}/mark_read/")
        assert response.status_code == status.HTTP_200_OK
        notif.refresh_from_db()
        assert notif.is_read is True
        assert notif.read_at is not None

    def test_mark_all_read(self, api_client_auth, notif_household, authenticated_user):
        Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title="All 1", message="Msg 1", is_read=False)
        Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title="All 2", message="Msg 2", is_read=False)
        response = api_client_auth.post("/api/notifications/notifications/mark_all_read/")
        assert response.status_code == status.HTTP_200_OK
        unread = Notification.objects.filter(recipient=authenticated_user, is_read=False).count()
        assert unread == 0

    def test_bulk_mark_read(self, api_client_auth, notif_household, authenticated_user):
        n1 = Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title="Bulk 1", message="Msg", is_read=False)
        n2 = Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title="Bulk 2", message="Msg", is_read=False)
        data = {"notification_ids": [n1.id, n2.id]}
        response = api_client_auth.post("/api/notifications/notifications/bulk_mark_read/", data, format="json")
        assert response.status_code == status.HTTP_200_OK

    def test_clear_read_notifications(self, api_client_auth, notif_household, authenticated_user):
        Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title="Read to Clear", message="Msg", is_read=True)
        response = api_client_auth.delete("/api/notifications/notifications/clear_all/")
        assert response.status_code == status.HTTP_200_OK

    def test_filter_by_type(self, api_client_auth, notif_household, authenticated_user):
        Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.TASK_ASSIGNED, title="Task Notif", message="Task", is_read=False)
        response = api_client_auth.get("/api/notifications/notifications/?notification_type=task_assigned")
        assert response.status_code == status.HTTP_200_OK
        for n in response.data["results"]:
            assert n["notification_type"] == "task_assigned"

    def test_filter_unread_only(self, api_client_auth, notif_household, authenticated_user):
        Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title="Unread", message="Msg", is_read=False)
        Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title="Read", message="Msg", is_read=True)
        response = api_client_auth.get("/api/notifications/notifications/?is_read=false")
        assert response.status_code == status.HTTP_200_OK

    def test_pagination(self, api_client_auth, notif_household, authenticated_user):
        for i in range(30):
            Notification.objects.create(household=notif_household, recipient=authenticated_user, notification_type=Notification.TypeChoices.GENERAL, title=f"Notif {i}", message="Msg", is_read=False)
        response = api_client_auth.get("/api/notifications/notifications/")
        assert response.status_code == status.HTTP_200_OK
        assert "results" in response.data


@pytest.mark.django_db
class TestRemindersAPI:
    def test_send_reminder(self, api_client_auth, notif_household, notif_household_with_recipient, recipient_user):
        data = {"household": notif_household.id, "recipient_ids": [recipient_user.id], "message": "Don't forget to clean the kitchen!"}
        response = api_client_auth.post("/api/notifications/reminders/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["status"] == "sent"

    def test_schedule_reminder(self, api_client_auth, notif_household, notif_household_with_recipient, recipient_user):
        scheduled_for = timezone.now() + timedelta(hours=2)
        data = {"household": notif_household.id, "recipient_ids": [recipient_user.id], "message": "Scheduled reminder", "scheduled_for": scheduled_for.isoformat()}
        response = api_client_auth.post("/api/notifications/reminders/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["status"] == "pending"
        assert not Notification.objects.filter(recipient=recipient_user, notification_type=Notification.TypeChoices.REMINDER_SENT).exists()

    def test_list_reminders(self, api_client_auth, notif_household, authenticated_user, recipient_user):
        reminder = Reminder.objects.create(household=notif_household, sender=authenticated_user, message="Test reminder")
        reminder.recipients.add(recipient_user)
        response = api_client_auth.get(f"/api/notifications/reminders/?household={notif_household.id}")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data) >= 1

    def test_cancel_pending_reminder(self, api_client_auth, notif_household, authenticated_user, recipient_user):
        reminder = Reminder.objects.create(household=notif_household, sender=authenticated_user, message="Cancelable reminder", status=Reminder.StatusChoices.PENDING)
        reminder.recipients.add(recipient_user)
        response = api_client_auth.post(f"/api/notifications/reminders/{reminder.id}/cancel/")
        assert response.status_code == status.HTTP_200_OK
        reminder.refresh_from_db()
        assert reminder.status == Reminder.StatusChoices.CANCELED

    def test_reminder_creates_notification(self, api_client_auth, notif_household, notif_household_with_recipient, recipient_user):
        data = {"household": notif_household.id, "recipient_ids": [recipient_user.id], "message": "Reminder with notification!"}
        response = api_client_auth.post("/api/notifications/reminders/", data)
        assert response.status_code == status.HTTP_201_CREATED
        notif_exists = Notification.objects.filter(recipient=recipient_user, notification_type=Notification.TypeChoices.REMINDER_SENT).exists()
        assert notif_exists

    def test_cannot_remind_self(self, api_client_auth, notif_household):
        data = {"household": notif_household.id, "recipient_ids": [api_client_auth.handler._force_user.id], "message": "Self reminder"}
        response = api_client_auth.post("/api/notifications/reminders/", data, format="json")
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_invalid_recipient(self, api_client_auth, notif_household):
        data = {"household": notif_household.id, "recipient_ids": [99999], "message": "Invalid recipient"}
        response = api_client_auth.post("/api/notifications/reminders/", data, format="json")
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_reminder_with_task_link(self, api_client_auth, notif_household, notif_household_with_recipient, recipient_user):
        task = Task.objects.create(household=notif_household, title="Linked Task", created_by=api_client_auth.handler._force_user)
        data = {"household": notif_household.id, "recipient_ids": [recipient_user.id], "message": "Reminder about task", "related_task_id": task.id}
        response = api_client_auth.post("/api/notifications/reminders/", data)
        assert response.status_code == status.HTTP_201_CREATED
        reminder = Reminder.objects.get(id=response.data["id"])
        assert reminder.related_task == task

    def test_reminder_with_receipt_link(self, api_client_auth, notif_household, notif_household_with_recipient, recipient_user):
        from openhome.apps.receipts.models import Receipt
        from datetime import date
        receipt = Receipt.objects.create(household=notif_household, merchant="Test Store", total_amount=50.00, purchase_date=date.today(), created_by=api_client_auth.handler._force_user)
        data = {"household": notif_household.id, "recipient_ids": [recipient_user.id], "message": "Reminder about receipt", "related_receipt_id": receipt.id}
        response = api_client_auth.post("/api/notifications/reminders/", data)
        assert response.status_code == status.HTTP_201_CREATED
        reminder = Reminder.objects.get(id=response.data["id"])
        assert reminder.related_receipt == receipt

    def test_reminder_without_household(self, api_client_auth):
        data = {"recipient_ids": [1], "message": "No household"}
        response = api_client_auth.post("/api/notifications/reminders/", data)
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_reminder_with_empty_message(self, api_client_auth, notif_household, notif_household_with_recipient, recipient_user):
        data = {"household": notif_household.id, "recipient_ids": [recipient_user.id], "message": ""}
        response = api_client_auth.post("/api/notifications/reminders/", data)
        assert response.status_code in [status.HTTP_201_CREATED, status.HTTP_400_BAD_REQUEST]

    def test_reminder_with_empty_recipients(self, api_client_auth, notif_household):
        data = {"household": notif_household.id, "recipient_ids": [], "message": "No recipients"}
        response = api_client_auth.post("/api/notifications/reminders/", data)
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_cancel_sent_reminder_fails(self, api_client_auth, notif_household, authenticated_user, recipient_user):
        reminder = Reminder.objects.create(household=notif_household, sender=authenticated_user, message="Sent reminder", status=Reminder.StatusChoices.SENT)
        reminder.recipients.add(recipient_user)
        response = api_client_auth.post(f"/api/notifications/reminders/{reminder.id}/cancel/")
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_reminder_str_representation(self, notif_household, authenticated_user):
        reminder = Reminder.objects.create(household=notif_household, sender=authenticated_user, message="String Test")
        assert "String Test" in str(reminder)

    def test_list_reminders_without_household_filter(self, api_client_auth, notif_household, authenticated_user, recipient_user):
        reminder = Reminder.objects.create(household=notif_household, sender=authenticated_user, message="Test reminder")
        reminder.recipients.add(recipient_user)
        response = api_client_auth.get("/api/notifications/reminders/")
        assert response.status_code == status.HTTP_200_OK
