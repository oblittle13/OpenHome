from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import Task, TaskComment, RecurringRule
from openhome.apps.households.models import Household

User = get_user_model()


class TaskCommentSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()

    class Meta:
        model = TaskComment
        fields = ["id", "task", "author", "author_name", "content", "created_at", "updated_at"]
        read_only_fields = ["id", "author", "created_at", "updated_at"]

    def get_author_name(self, obj):
        return obj.author.full_name


class RecurringRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = RecurringRule
        fields = ["id", "household", "title", "description", "frequency", "interval", "start_date", "end_date", "max_occurrences", "priority", "assigned_to", "created_by", "is_active", "next_due", "created_at"]
        read_only_fields = ["id", "created_by", "created_at", "next_due"]


class TaskSerializer(serializers.ModelSerializer):
    assigned_to_name = serializers.SerializerMethodField()
    assigned_to_details = serializers.SerializerMethodField()
    comment_count = serializers.SerializerMethodField()
    is_overdue = serializers.BooleanField(read_only=True)
    household_name = serializers.CharField(source="household.name", read_only=True)
    blocked_by = serializers.SerializerMethodField()
    blocked_by_ids = serializers.ListField(child=serializers.IntegerField(), write_only=True, required=False, default=list)

    class Meta:
        model = Task
        fields = ["id", "household", "household_name", "title", "description", "status", "priority", "assigned_to", "assigned_to_name", "assigned_to_details", "created_by", "due_date", "completed_at", "estimated_duration", "position", "tags", "is_recurring_instance", "recurring_rule", "recurring_instance_of", "blocked_by", "blocked_by_ids", "comment_count", "is_overdue", "is_completed", "created_at", "updated_at"]
        read_only_fields = ["id", "created_by", "completed_at", "is_recurring_instance", "created_at", "updated_at"]

    def get_assigned_to_name(self, obj):
        if obj.assigned_to:
            return obj.assigned_to.full_name
        return None

    def get_assigned_to_details(self, obj):
        if obj.assigned_to:
            return {"id": obj.assigned_to.id, "username": obj.assigned_to.username, "full_name": obj.assigned_to.full_name, "avatar": str(obj.assigned_to.avatar.url) if obj.assigned_to.avatar else None}
        return None

    def get_comment_count(self, obj):
        return obj.comments.count()

    def get_blocked_by(self, obj):
        return list(obj.blocked_by.values_list("id", flat=True))

    def validate_household(self, value):
        if not value.memberships.filter(user=self.context["request"].user).exists():
            raise serializers.ValidationError("You are not a member of this household")
        return value

    def validate_assigned_to(self, value):
        if value and self.instance:
            if self.initial_data.get("household"):
                household_id = self.initial_data.get("household")
                if not Household.objects.filter(id=household_id, memberships__user=value).exists():
                    raise serializers.ValidationError("Assigned user is not a member of this household")
        return value

    def create(self, validated_data):
        blocked_by_ids = validated_data.pop("blocked_by_ids", [])
        validated_data["created_by"] = self.context["request"].user
        task = super().create(validated_data)
        if blocked_by_ids:
            task.blocked_by.set(blocked_by_ids)
        return task

    def update(self, instance, validated_data):
        blocked_by_ids = validated_data.pop("blocked_by_ids", None)
        instance = super().update(instance, validated_data)
        if blocked_by_ids is not None:
            instance.blocked_by.set(blocked_by_ids)
        return instance


class TaskCreateSerializer(TaskSerializer):
    create_recurring = serializers.BooleanField(default=False)
    recurring_data = RecurringRuleSerializer(required=False)

    class Meta(TaskSerializer.Meta):
        fields = TaskSerializer.Meta.fields + ["create_recurring", "recurring_data"]

    def validate(self, attrs):
        if attrs.get("status") == Task.StatusChoices.DONE and not attrs.get("due_date"):
            pass
        return attrs


class TaskListSerializer(serializers.ModelSerializer):
    assigned_to_name = serializers.SerializerMethodField()
    is_overdue = serializers.BooleanField(read_only=True)
    blocked_by = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = ["id", "household", "title", "status", "priority", "assigned_to", "assigned_to_name", "due_date", "completed_at", "is_overdue", "is_completed", "position", "blocked_by", "created_at"]

    def get_assigned_to_name(self, obj):
        if obj.assigned_to:
            return obj.assigned_to.full_name
        return None

    def get_blocked_by(self, obj):
        return list(obj.blocked_by.values_list("id", flat=True))


class UpcomingTaskSerializer(serializers.ModelSerializer):
    assigned_to_name = serializers.SerializerMethodField()
    is_overdue = serializers.BooleanField(read_only=True)

    class Meta:
        model = Task
        fields = ["id", "household", "title", "status", "priority", "assigned_to", "assigned_to_name", "due_date", "is_overdue", "is_completed"]

    def get_assigned_to_name(self, obj):
        if obj.assigned_to:
            return obj.assigned_to.full_name
        return None
        fields = ["id", "household", "title", "status", "priority", "assigned_to", "assigned_to_name", "due_date", "is_overdue", "is_completed"]