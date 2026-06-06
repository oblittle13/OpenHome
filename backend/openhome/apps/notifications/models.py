from django.conf import settings
from django.db import models
from django.utils import timezone


class Notification(models.Model):
    class TypeChoices(models.TextChoices):
        TASK_ASSIGNED = "task_assigned", "Task Assigned"
        TASK_DUE_SOON = "task_due_soon", "Task Due Soon"
        TASK_OVERDUE = "task_overdue", "Task Overdue"
        TASK_COMPLETED = "task_completed", "Task Completed"
        TASK_COMMENT = "task_comment", "Task Comment"
        TASK_UPDATED = "task_updated", "Task Updated"
        EVENT_ASSIGNED = "event_assigned", "Event Assigned"
        EVENT_UPDATED = "event_updated", "Event Updated"
        REMINDER_SENT = "reminder_sent", "Reminder Sent"
        BUDGET_EXCEEDED = "budget_exceeded", "Budget Exceeded"
        RECEIPT_ADDED = "receipt_added", "Receipt Added"
        RECEIPT_UNALLOCATED = "receipt_unallocated", "Receipt Unallocated Items"
        RECEIPT_COMMENT = "receipt_comment", "Receipt Comment"
        MEMBER_JOINED = "member_joined", "Member Joined"
        INVITE_RECEIVED = "invite_received", "Invite Received"
        COMMENT_MENTION = "comment_mention", "Comment Mention"
        COMMENT_REPLY = "comment_reply", "Comment Reply"
        GENERAL = "general", "General"

    household = models.ForeignKey("households.Household", on_delete=models.CASCADE, related_name="notifications")
    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="sent_notifications")
    notification_type = models.CharField(max_length=30, choices=TypeChoices.choices)
    title = models.CharField(max_length=200)
    message = models.TextField()
    link = models.CharField(max_length=500, blank=True)
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    related_task = models.ForeignKey("tasks.Task", on_delete=models.SET_NULL, null=True, blank=True, related_name="notifications")
    related_event = models.ForeignKey("calendar.CalendarEvent", on_delete=models.SET_NULL, null=True, blank=True, related_name="notifications")
    related_receipt = models.ForeignKey("receipts.Receipt", on_delete=models.SET_NULL, null=True, blank=True, related_name="notifications")
    related_category = models.ForeignKey("budget.BudgetCategory", on_delete=models.SET_NULL, null=True, blank=True, related_name="notifications")
    metadata = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "notifications"
        verbose_name = "notification"
        verbose_name_plural = "notifications"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["recipient", "is_read"]),
            models.Index(fields=["created_at"]),
        ]

    def __str__(self):
        return f"{self.notification_type}: {self.title}"

    def mark_read(self):
        if not self.is_read:
            self.is_read = True
            self.read_at = timezone.now()
            self.save(update_fields=["is_read", "read_at"])


class Reminder(models.Model):
    class StatusChoices(models.TextChoices):
        PENDING = "pending", "Pending"
        SENT = "sent", "Sent"
        CANCELED = "canceled", "Canceled"
        FAILED = "failed", "Failed"

    household = models.ForeignKey("households.Household", on_delete=models.CASCADE, related_name="reminders")
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="sent_reminders")
    recipients = models.ManyToManyField(settings.AUTH_USER_MODEL, related_name="received_reminders")
    message = models.TextField()
    related_task = models.ForeignKey("tasks.Task", on_delete=models.SET_NULL, null=True, blank=True, related_name="reminders")
    related_event = models.ForeignKey("calendar.CalendarEvent", on_delete=models.SET_NULL, null=True, blank=True, related_name="reminders")
    related_receipt = models.ForeignKey("receipts.Receipt", on_delete=models.SET_NULL, null=True, blank=True, related_name="reminders")
    scheduled_for = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=StatusChoices.choices, default=StatusChoices.PENDING)
    sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "reminders"
        verbose_name = "reminder"
        verbose_name_plural = "reminders"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Reminder from {self.sender}: {self.message[:50]}"

    def send(self):
        for recipient in self.recipients.all():
            from .services import NotificationService
            NotificationService.send_reminder(self, recipient)
        self.status = self.StatusChoices.SENT
        self.sent_at = timezone.now()
        self.save(update_fields=["status", "sent_at"])