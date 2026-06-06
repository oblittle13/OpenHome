from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters import rest_framework as filters
from django.db.models import Q
from django.utils import timezone

from .models import Notification, Reminder
from .serializers import NotificationSerializer, ReminderSerializer, SendReminderSerializer, BulkNotificationActionSerializer
from openhome.apps.core.permissions import IsHouseholdMember


class NotificationFilter(filters.FilterSet):
    household = filters.NumberFilter()
    is_read = filters.BooleanFilter()
    notification_type = filters.ChoiceFilter(choices=Notification.TypeChoices.choices)
    created_after = filters.DateTimeFilter(field_name="created_at", lookup_expr="gte")

    class Meta:
        model = Notification
        fields = ["household", "is_read", "notification_type"]


class NotificationViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    filterset_class = NotificationFilter
    ordering = ["-created_at"]

    def get_queryset(self):
        return Notification.objects.filter(recipient=self.request.user).order_by("-created_at")

    def get_serializer_class(self):
        return NotificationSerializer

    @action(detail=False, methods=["get"])
    def unread_count(self, request):
        count = self.get_queryset().filter(is_read=False).count()
        return Response({"unread": count})

    @action(detail=False, methods=["get"])
    def unread(self, request):
        notifications = self.get_queryset().filter(is_read=False)[:50]
        return Response(NotificationSerializer(notifications, many=True).data)

    @action(detail=True, methods=["post"])
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        notification.mark_read()
        return Response(NotificationSerializer(notification).data)

    @action(detail=False, methods=["post"])
    def mark_all_read(self, request):
        self.get_queryset().filter(is_read=False).update(is_read=True, read_at=timezone.now())
        return Response({"message": "All notifications marked as read"})

    @action(detail=False, methods=["post"])
    def bulk_mark_read(self, request):
        serializer = BulkNotificationActionSerializer(data=request.data)
        if serializer.is_valid():
            self.get_queryset().filter(id__in=serializer.validated_data["notification_ids"], is_read=False).update(is_read=True, read_at=timezone.now())
            return Response({"message": "Notifications marked as read"})
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=False, methods=["delete"])
    def clear_all(self, request):
        deleted, _ = self.get_queryset().filter(is_read=True).delete()
        return Response({"deleted": deleted})


class ReminderViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, IsHouseholdMember]
    serializer_class = ReminderSerializer

    def get_queryset(self):
        return Reminder.objects.filter(Q(sender=self.request.user) | Q(recipients=self.request.user)).distinct()

    def create(self, request):
        serializer = SendReminderSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        household_id = request.data.get("household")
        if not household_id:
            return Response({"error": "household is required"}, status=status.HTTP_400_BAD_REQUEST)

        from openhome.apps.households.models import Household
        household = Household.objects.filter(id=household_id, memberships__user=request.user).first()
        if not household:
            return Response({"error": "Household not found"}, status=status.HTTP_404_NOT_FOUND)

        recipient_ids = serializer.validated_data["recipient_ids"]
        recipients = list(household.memberships.filter(user_id__in=recipient_ids).values_list("user_id", flat=True))
        if len(recipients) != len(recipient_ids):
            return Response({"error": "Some recipients are not household members"}, status=status.HTTP_400_BAD_REQUEST)

        if request.user.id in recipient_ids:
            return Response({"error": "You cannot send a reminder to yourself"}, status=status.HTTP_400_BAD_REQUEST)

        reminder = Reminder.objects.create(
            household=household, sender=request.user, message=serializer.validated_data["message"], related_task_id=serializer.validated_data.get("related_task_id"), related_event_id=serializer.validated_data.get("related_event_id"), related_receipt_id=serializer.validated_data.get("related_receipt_id"), scheduled_for=serializer.validated_data.get("scheduled_for"),
        )
        reminder.recipients.set(recipient_ids)
        if not reminder.scheduled_for or reminder.scheduled_for <= timezone.now():
            reminder.send()

        return Response(ReminderSerializer(reminder).data, status=status.HTTP_201_CREATED)

    def list(self, request):
        reminders = self.get_queryset()
        household_id = request.query_params.get("household")
        if household_id:
            reminders = reminders.filter(household_id=household_id)
        return Response(ReminderSerializer(reminders, many=True).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        reminder = self.get_object()
        if reminder.sender != request.user:
            return Response({"error": "Only the sender can cancel this reminder"}, status=status.HTTP_403_FORBIDDEN)
        if reminder.status != Reminder.StatusChoices.PENDING:
            return Response({"error": "Only pending reminders can be canceled"}, status=status.HTTP_400_BAD_REQUEST)
        reminder.status = Reminder.StatusChoices.CANCELED
        reminder.save()
        return Response(ReminderSerializer(reminder).data)
