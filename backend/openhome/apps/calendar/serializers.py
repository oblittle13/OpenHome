from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import CalendarEvent

User = get_user_model()


class CalendarEventSerializer(serializers.ModelSerializer):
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
        start = attrs.get("start_time")
        end = attrs.get("end_time")
        if start and end and end <= start:
            raise serializers.ValidationError({"end_time": "End time must be after start time."})
        if start and end:
            duration = (end - start).total_seconds()
            if duration > 86400 * 7:
                raise serializers.ValidationError({"end_time": "Event duration cannot exceed 7 days."})
        return attrs

    def create(self, validated_data):
        validated_data["created_by"] = self.context["request"].user
        return super().create(validated_data)


class CalendarEventListSerializer(serializers.ModelSerializer):
    assigned_to_name = serializers.SerializerMethodField()
    duration_minutes = serializers.IntegerField(read_only=True)

    class Meta:
        model = CalendarEvent
        fields = ["id", "household", "title", "color", "start_time", "end_time", "is_all_day", "assigned_to", "assigned_to_name", "task", "duration_minutes"]

    def get_assigned_to_name(self, obj):
        return obj.assigned_to.full_name if obj.assigned_to else None