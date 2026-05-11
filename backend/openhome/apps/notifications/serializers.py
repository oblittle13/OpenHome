from rest_framework import serializers
from .models import Notification, Reminder


class NotificationSerializer(serializers.ModelSerializer):
    sender_name = serializers.SerializerMethodField()
    household_name = serializers.CharField(source="household.name", read_only=True)

    class Meta:
        model = Notification
        fields = ["id", "household", "household_name", "recipient", "sender", "sender_name", "notification_type", "title", "message", "link", "is_read", "read_at", "related_task", "related_event", "related_receipt", "related_category", "metadata", "created_at"]
        read_only_fields = ["id", "household", "sender", "created_at"]

    def get_sender_name(self, obj):
        return obj.sender.full_name if obj.sender else None


class ReminderSerializer(serializers.ModelSerializer):
    recipient_names = serializers.SerializerMethodField()
    sender_name = serializers.SerializerMethodField()

    class Meta:
        model = Reminder
        fields = ["id", "household", "sender", "sender_name", "recipients", "recipient_names", "message", "related_task", "related_event", "related_receipt", "scheduled_for", "status", "sent_at", "created_at"]
        read_only_fields = ["id", "sender", "status", "sent_at", "created_at"]

    def get_recipient_names(self, obj):
        return [r.full_name for r in obj.recipients.all()]

    def get_sender_name(self, obj):
        return obj.sender.full_name if obj.sender else None


class SendReminderSerializer(serializers.Serializer):
    recipient_ids = serializers.ListField(child=serializers.IntegerField(), min_length=1)
    message = serializers.CharField(min_length=1, max_length=1000)
    related_task_id = serializers.IntegerField(required=False)
    related_event_id = serializers.IntegerField(required=False)
    related_receipt_id = serializers.IntegerField(required=False)
    scheduled_for = serializers.DateTimeField(required=False)


class BulkNotificationActionSerializer(serializers.Serializer):
    notification_ids = serializers.ListField(child=serializers.IntegerField(), min_length=1)