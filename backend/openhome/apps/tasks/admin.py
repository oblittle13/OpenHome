from django.contrib import admin
from .models import Task, TaskComment, RecurringRule


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ["title", "household", "status", "priority", "assigned_to", "due_date", "created_at"]
    list_filter = ["status", "priority", "household", "created_at"]
    search_fields = ["title", "description"]


@admin.register(TaskComment)
class TaskCommentAdmin(admin.ModelAdmin):
    list_display = ["task", "author", "created_at"]
    list_filter = ["created_at"]


@admin.register(RecurringRule)
class RecurringRuleAdmin(admin.ModelAdmin):
    list_display = ["title", "household", "frequency", "interval", "is_active", "next_due"]
    list_filter = ["frequency", "is_active", "household"]