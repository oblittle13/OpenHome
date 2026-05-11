from django.conf import settings
from django.db import models


class CalendarEvent(models.Model):
    household = models.ForeignKey("households.Household", on_delete=models.CASCADE, related_name="calendar_events")
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    location = models.CharField(max_length=300, blank=True)
    color = models.CharField(max_length=7, default="#6366F1")
    start_time = models.DateTimeField()
    end_time = models.DateTimeField()
    is_all_day = models.BooleanField(default=False)
    assigned_to = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_events")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="created_events")
    task = models.ForeignKey("tasks.Task", on_delete=models.SET_NULL, null=True, blank=True, related_name="calendar_events")
    event_reminders = models.JSONField(default=list, help_text="Reminder times for this event")
    recurrence_rule = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "calendar_events"
        verbose_name = "calendar event"
        verbose_name_plural = "calendar events"
        ordering = ["start_time"]

    def __str__(self):
        return self.title

    @property
    def duration_minutes(self):
        if self.end_time and self.start_time:
            return int((self.end_time - self.start_time).total_seconds() / 60)
        return 0

    @property
    def is_past(self):
        return self.end_time < settings.NOW if hasattr(settings, "NOW") else self.end_time < __import__("django.utils.timezone").now()

    @property
    def overlaps(self):
        return CalendarEvent.objects.filter(
            household=self.household,
            start_time__lt=self.end_time,
            end_time__gt=self.start_time,
        ).exclude(pk=self.pk).exists()