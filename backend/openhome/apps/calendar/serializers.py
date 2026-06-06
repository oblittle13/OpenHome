from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import CalendarEvent

User = get_user_model()


class CalendarEventSerializer(serializers.ModelSerializer):
    reminders = serializers.JSONField(source="event_reminders", required=False)
    assigned_to_name = serializers.SerializerMethodField()
    duration_minutes = serializers.IntegerField(read_only=True)
    household_name = serializers.CharField(source="household.name", read_only=True)
    task_title = serializers.CharField(source="task.title", read_only=True, allow_null=True)
    overlaps = serializers.SerializerMethodField()

    class Meta:
        model = CalendarEvent
        fields = ["id", "household", "household_name", "title", "description", "location", "color", "start_time", "end_time", "is_all_day", "assigned_to", "assigned_to_name", "task", "task_title", "reminders", "recurrence_rule", "duration_minutes", "overlaps", "created_by", "created_at", "updated_at"]
        read_only_fields = ["id", "created_by", "created_at", "updated_at", "duration_minutes"]

    def get_assigned_to_name(self, obj):
        return obj.assigned_to.full_name if obj.assigned_to else None

    def get_overlaps(self, obj):
        return obj.overlaps

    def validate(self, attrs):
        start = attrs.get("start_time") or getattr(self.instance, "start_time", None)
        end = attrs.get("end_time") or getattr(self.instance, "end_time", None)
        household = attrs.get("household") or getattr(self.instance, "household", None)
        assigned_to = attrs.get("assigned_to")
        if start and end and end <= start:
            raise serializers.ValidationError({"end_time": "End time must be after start time."})
        if start and end:
            duration = (end - start).total_seconds()
            if duration > 86400 * 7:
                raise serializers.ValidationError({"end_time": "Event duration cannot exceed 7 days."})
        if assigned_to and household and not household.memberships.filter(user=assigned_to).exists():
            raise serializers.ValidationError({"assigned_to": "Assigned user is not a member of this household."})
        return attrs

    def create(self, validated_data):
        validated_data["created_by"] = self.context["request"].user
        return super().create(validated_data)


class CalendarEventListSerializer(serializers.ModelSerializer):
    assigned_to_name = serializers.SerializerMethodField()
    duration_minutes = serializers.IntegerField(read_only=True)

    class Meta:
        model = CalendarEvent
        fields = ["id", "household", "title", "description", "location", "color", "start_time", "end_time", "is_all_day", "assigned_to", "assigned_to_name", "task", "recurrence_rule", "duration_minutes", "created_by", "created_at"]

    def get_assigned_to_name(self, obj):
        return obj.assigned_to.full_name if obj.assigned_to else None
