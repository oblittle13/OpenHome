from django.utils import timezone
from .models import Notification


class NotificationService:
    @staticmethod
    def create_notification(household, recipient, notification_type, title, message, sender=None, link="", **kwargs):
        if recipient == sender:
            return None
        return Notification.objects.create(
            household=household,
            recipient=recipient,
            sender=sender,
            notification_type=notification_type,
            title=title,
            message=message,
            link=link,
            **{k: v for k, v in kwargs.items() if v is not None},
        )

    @staticmethod
    def notify_task_assigned(task, sender):
        if not task.assigned_to:
            return
        return NotificationService.create_notification(
            household=task.household,
            recipient=task.assigned_to,
            sender=sender,
            notification_type=Notification.TypeChoices.TASK_ASSIGNED,
            title=f"New task assigned: {task.title}",
            message=f"You have been assigned the task '{task.title}' in {task.household.name}.",
            link=f"/tasks/{task.id}",
            related_task=task,
            metadata={"task_id": task.id, "task_title": task.title, "priority": task.priority},
        )

    @staticmethod
    def notify_task_completed(task, sender):
        if not task.created_by:
            return
        if task.created_by == sender:
            return
        return NotificationService.create_notification(
            household=task.household,
            recipient=task.created_by,
            sender=sender,
            notification_type=Notification.TypeChoices.TASK_COMPLETED,
            title=f"Task completed: {task.title}",
            message=f"'{task.title}' has been marked as done.",
            link=f"/tasks/{task.id}",
            related_task=task,
        )

    @staticmethod
    def notify_task_comment(task, comment, sender):
        if not task.assigned_to:
            return
        if task.assigned_to == sender:
            return
        return NotificationService.create_notification(
            household=task.household,
            recipient=task.assigned_to,
            sender=sender,
            notification_type=Notification.TypeChoices.TASK_COMMENT,
            title=f"New comment on '{task.title}'",
            message=f"{sender.full_name} commented: {comment.content[:100]}",
            link=f"/tasks/{task.id}",
            related_task=task,
        )

    @staticmethod
    def notify_event_assigned(event, sender):
        if not event.assigned_to:
            return
        return NotificationService.create_notification(
            household=event.household,
            recipient=event.assigned_to,
            sender=sender,
            notification_type=Notification.TypeChoices.EVENT_ASSIGNED,
            title=f"New event assigned: {event.title}",
            message=f"You have been assigned to '{event.title}' on {event.start_time.strftime('%b %d, %Y at %I:%M %p')}.",
            link="/calendar",
            related_event=event,
        )

    @staticmethod
    def send_reminder(reminder, recipient):
        return NotificationService.create_notification(
            household=reminder.household,
            recipient=recipient,
            sender=reminder.sender,
            notification_type=Notification.TypeChoices.REMINDER_SENT,
            title="You have a reminder",
            message=reminder.message,
            link=f"/tasks/{reminder.related_task_id}" if reminder.related_task else "/notifications",
            related_task=reminder.related_task,
            related_event=reminder.related_event,
            metadata={"reminder_id": reminder.id},
        )

    @staticmethod
    def notify_budget_exceeded(category, total_spending, budget, recipient=None):
        recipients = list(category.household.memberships.values_list("user_id", flat=True))
        notifications = []
        for user_id in recipients:
            if recipient and user_id == recipient.id:
                continue
            notifications.append(
                NotificationService.create_notification(
                    household=category.household,
                    recipient_id=user_id,
                    notification_type=Notification.TypeChoices.BUDGET_EXCEEDED,
                    title=f"Budget exceeded: {category.name}",
                    message=f"The {category.name} budget has been exceeded. Spending: ${total_spending:.2f}, Budget: ${budget:.2f}.",
                    link="/budget",
                    related_category=category,
                    metadata={"category_id": category.id, "total_spending": str(total_spending), "budget": str(budget)},
                )
            )
        return notifications

    @staticmethod
    def notify_receipt_added(receipt, sender):
        recipients = list(receipt.household.memberships.exclude(id=sender.id).values_list("user_id", flat=True))
        notifications = []
        for user_id in recipients:
            notifications.append(
                NotificationService.create_notification(
                    household=receipt.household,
                    recipient_id=user_id,
                    sender=sender,
                    notification_type=Notification.TypeChoices.RECEIPT_ADDED,
                    title=f"New receipt from {receipt.merchant}",
                    message=f"{sender.full_name} added a receipt for ${receipt.total_amount:.2f}.",
                    link=f"/receipts/{receipt.id}",
                    related_receipt=receipt,
                )
            )
        return notifications

    @staticmethod
    def send_due_soon_notifications():
        from openhome.apps.tasks.models import Task
        from datetime import timedelta
        due_window = timezone.now() + timedelta(hours=24)
        due_soon = Task.objects.filter(
            due_date__lte=due_window, due_date__gt=timezone.now(), status__in=[Task.StatusChoices.TODO, Task.StatusChoices.IN_PROGRESS, Task.StatusChoices.BLOCKED]
        )
        notifications = []
        for task in due_soon:
            if task.assigned_to:
                existing = Notification.objects.filter(recipient=task.assigned_to, related_task=task, notification_type=Notification.TypeChoices.TASK_DUE_SOON, is_read=False).exists()
                if not existing:
                    notifications.append(
                        NotificationService.create_notification(
                            household=task.household,
                            recipient=task.assigned_to,
                            notification_type=Notification.TypeChoices.TASK_DUE_SOON,
                            title=f"Task due soon: {task.title}",
                            message=f"'{task.title}' is due at {task.due_date.strftime('%I:%M %p')} today.",
                            link=f"/tasks/{task.id}",
                            related_task=task,
                        )
                    )
        return notifications

    @staticmethod
    def send_overdue_notifications():
        from openhome.apps.tasks.models import Task
        overdue = Task.objects.filter(due_date__lt=timezone.now(), status__in=[Task.StatusChoices.TODO, Task.StatusChoices.IN_PROGRESS, Task.StatusChoices.BLOCKED])
        notifications = []
        for task in overdue:
            if task.assigned_to:
                existing = Notification.objects.filter(recipient=task.assigned_to, related_task=task, notification_type=Notification.TypeChoices.TASK_OVERDUE, is_read=False).exists()
                if not existing:
                    notifications.append(
                        NotificationService.create_notification(
                            household=task.household,
                            recipient=task.assigned_to,
                            notification_type=Notification.TypeChoices.TASK_OVERDUE,
                            title=f"Overdue task: {task.title}",
                            message=f"'{task.title}' was due on {task.due_date.strftime('%b %d at %I:%M %p')} and is now overdue.",
                            link=f"/tasks/{task.id}",
                            related_task=task,
                        )
                    )
        return notifications