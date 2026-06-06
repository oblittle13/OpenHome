from django.conf import settings
from django.db import models
from django.utils import timezone
from dateutil.relativedelta import relativedelta


class Task(models.Model):
    class StatusChoices(models.TextChoices):
        BACKLOG = "backlog", "Backlog"
        TODO = "todo", "To Do"
        IN_PROGRESS = "in_progress", "In Progress"
        BLOCKED = "blocked", "Blocked"
        DONE = "done", "Done"
        CANCELED = "canceled", "Canceled"

    class PriorityChoices(models.TextChoices):
        LOW = "low", "Low"
        MEDIUM = "medium", "Medium"
        HIGH = "high", "High"
        URGENT = "urgent", "Urgent"

    household = models.ForeignKey("households.Household", on_delete=models.CASCADE, related_name="tasks")
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=StatusChoices.choices, default=StatusChoices.BACKLOG)
    priority = models.CharField(max_length=20, choices=PriorityChoices.choices, default=PriorityChoices.MEDIUM)
    assigned_to = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_tasks")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="created_tasks")
    due_date = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    estimated_duration = models.IntegerField(null=True, blank=True, help_text="Estimated duration in minutes")
    position = models.IntegerField(default=0)
    tags = models.JSONField(default=list)
    is_recurring_instance = models.BooleanField(default=False)
    recurring_rule = models.ForeignKey("RecurringRule", on_delete=models.SET_NULL, null=True, blank=True, related_name="tasks")
    recurring_instance_of = models.ForeignKey("self", on_delete=models.SET_NULL, null=True, blank=True, related_name="recurring_instances")
    blocked_by = models.ManyToManyField("self", symmetrical=False, blank=True, related_name="blocking")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "tasks"
        verbose_name = "task"
        verbose_name_plural = "tasks"
        ordering = ["position", "-created_at"]

    def __str__(self):
        return self.title

    @property
    def is_overdue(self):
        if self.due_date and self.status not in [self.StatusChoices.DONE, self.StatusChoices.CANCELED]:
            return self.due_date < timezone.now()
        return False

    @property
    def is_completed(self):
        return self.status in [self.StatusChoices.DONE, self.StatusChoices.CANCELED]

    def complete(self):
        self.status = self.StatusChoices.DONE
        self.completed_at = timezone.now()
        self.save()

    def reopen(self):
        self.status = self.StatusChoices.TODO
        self.completed_at = None
        self.save()


class TaskComment(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="task_comments")
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "task_comments"
        verbose_name = "task comment"
        verbose_name_plural = "task comments"
        ordering = ["created_at"]

    def __str__(self):
        return self.content


class RecurringRule(models.Model):
    class FrequencyChoices(models.TextChoices):
        DAILY = "daily", "Daily"
        WEEKLY = "weekly", "Weekly"
        MONTHLY = "monthly", "Monthly"
        YEARLY = "yearly", "Yearly"
        CUSTOM = "custom", "Custom"

    household = models.ForeignKey("households.Household", on_delete=models.CASCADE, related_name="recurring_rules")
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    frequency = models.CharField(max_length=20, choices=FrequencyChoices.choices)
    interval = models.IntegerField(default=1)
    start_date = models.DateTimeField()
    end_date = models.DateTimeField(null=True, blank=True)
    max_occurrences = models.IntegerField(null=True, blank=True)
    priority = models.CharField(max_length=20, choices=Task.PriorityChoices.choices, default=Task.PriorityChoices.MEDIUM)
    assigned_to = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="recurring_rules")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="created_recurring_rules")
    is_active = models.BooleanField(default=True)
    last_generated_at = models.DateTimeField(null=True, blank=True)
    next_due = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "recurring_rules"
        verbose_name = "recurring rule"
        verbose_name_plural = "recurring rules"

    def __str__(self):
        return f"{self.title} ({self.frequency})"

    def get_next_occurrence(self, from_date=None):
        if from_date is None:
            from_date = timezone.now()

        occurrences = self.get_occurrence_dates(from_date=from_date, limit=1)
        return occurrences[0] if occurrences else None

    def get_occurrence_dates(self, from_date=None, to_date=None, limit=100):
        if from_date is None:
            from_date = self.start_date

        dates = []
        current = self.start_date
        count = 0

        while len(dates) < limit:
            if self.end_date and current > self.end_date:
                break
            if self.max_occurrences and count >= self.max_occurrences:
                break

            if to_date and current > to_date:
                break

            if current >= from_date:
                dates.append(current)

            current = self._advance_date(current)
            count += 1

        return dates

    def _advance_date(self, current):
        freq = self.frequency
        interval = self.interval or 1

        if freq == self.FrequencyChoices.DAILY:
            return current + relativedelta(days=interval)
        elif freq == self.FrequencyChoices.WEEKLY:
            return current + relativedelta(weeks=interval)
        elif freq == self.FrequencyChoices.MONTHLY:
            return current + relativedelta(months=interval)
        elif freq == self.FrequencyChoices.YEARLY:
            return current + relativedelta(years=interval)
        elif freq == self.FrequencyChoices.CUSTOM:
            return current + relativedelta(days=interval)
        return current
