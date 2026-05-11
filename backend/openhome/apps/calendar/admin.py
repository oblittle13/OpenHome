from django.contrib import admin
from .models import CalendarEvent


@admin.register(CalendarEvent)
class CalendarEventAdmin(admin.ModelAdmin):
    list_display = ["title", "household", "start_time", "end_time", "is_all_day", "assigned_to", "created_by"]
    list_filter = ["is_all_day", "household", "start_time"]
    search_fields = ["title", "description", "location"]