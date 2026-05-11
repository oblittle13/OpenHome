from django.contrib import admin
from .models import Notification, Reminder


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ["title", "recipient", "notification_type", "is_read", "created_at"]
    list_filter = ["notification_type", "is_read", "household"]
    search_fields = ["title", "message"]


@admin.register(Reminder)
class ReminderAdmin(admin.ModelAdmin):
    list_display = ["__str__", "sender", "status", "scheduled_for", "sent_at", "created_at"]
    list_filter = ["status", "household"]