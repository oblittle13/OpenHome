from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters import rest_framework as filters
from django.utils import timezone
from datetime import timedelta

from .models import CalendarEvent
from .serializers import CalendarEventSerializer, CalendarEventListSerializer
from openhome.apps.notifications.services import NotificationService
from openhome.apps.core.permissions import IsHouseholdMember


class CalendarEventFilter(filters.FilterSet):
    household = filters.NumberFilter()
    assigned_to = filters.NumberFilter()
    start_after = filters.DateTimeFilter(field_name="start_time", lookup_expr="gte")
    end_before = filters.DateTimeFilter(field_name="end_time", lookup_expr="lte")
    date = filters.DateFilter(method="filter_date")
    range_start = filters.DateFilter(method="filter_range_start")
    range_end = filters.DateFilter(method="filter_range_end")

    class Meta:
        model = CalendarEvent
        fields = ["household", "assigned_to", "start_after", "end_before"]

    def filter_date(self, queryset, name, value):
        start = timezone.make_aware(timezone.datetime.combine(value, timezone.datetime.min.time()))
        end = timezone.make_aware(timezone.datetime.combine(value, timezone.datetime.max.time()))
        return queryset.filter(start_time__lte=end, end_time__gte=start)

    def filter_range_start(self, queryset, name, value):
        start = timezone.make_aware(timezone.datetime.combine(value, timezone.datetime.min.time()))
        return queryset.filter(end_time__gte=start)

    def filter_range_end(self, queryset, name, value):
        end = timezone.make_aware(timezone.datetime.combine(value, timezone.datetime.max.time()))
        return queryset.filter(start_time__lte=end)


class CalendarEventViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsHouseholdMember]
    filterset_class = CalendarEventFilter
    search_fields = ["title", "description", "location"]
    ordering_fields = ["start_time", "end_time", "title", "created_at"]
    ordering = ["start_time"]

    def get_queryset(self):
        return CalendarEvent.objects.filter(household__memberships__user=self.request.user).distinct()

    def get_serializer_class(self):
        if self.action == "list":
            return CalendarEventListSerializer
        return CalendarEventSerializer

    def perform_create(self, serializer):
        event = serializer.save()
        if event.assigned_to:
            NotificationService.notify_event_assigned(event, self.request.user)

    def perform_update(self, serializer):
        old_assigned = self.get_object().assigned_to
        event = serializer.save()
        if event.assigned_to and event.assigned_to != old_assigned:
            NotificationService.notify_event_assigned(event, self.request.user)

    @action(detail=False, methods=["get"])
    def month(self, request):
        year = int(request.query_params.get("year", timezone.now().year))
        month = int(request.query_params.get("month", timezone.now().month))
        household_id = request.query_params.get("household")

        start = timezone.make_aware(timezone.datetime(year, month, 1))
        if month == 12:
            end = timezone.make_aware(timezone.datetime(year + 1, 1, 1)) - timedelta(seconds=1)
        else:
            end = timezone.make_aware(timezone.datetime(year, month + 1, 1)) - timedelta(seconds=1)

        events = self.get_queryset().filter(start_time__lte=end, end_time__gte=start)
        if household_id:
            events = events.filter(household_id=household_id)

        return Response(CalendarEventListSerializer(events, many=True).data)

    @action(detail=False, methods=["get"])
    def week(self, request):
        date_str = request.query_params.get("date")
        household_id = request.query_params.get("household")
        if date_str:
            try:
                date = timezone.datetime.strptime(date_str, "%Y-%m-%d").date()
            except ValueError:
                date = timezone.now().date()
        else:
            date = timezone.now().date()

        start = timezone.make_aware(timezone.datetime.combine(date - timedelta(days=date.weekday()), timezone.datetime.min.time()))
        end = start + timedelta(days=7) - timedelta(seconds=1)

        events = self.get_queryset().filter(start_time__lt=end, end_time__gt=start)
        if household_id:
            events = events.filter(household_id=household_id)
        return Response(CalendarEventListSerializer(events, many=True).data)

    @action(detail=False, methods=["get"])
    def day(self, request):
        date_str = request.query_params.get("date")
        household_id = request.query_params.get("household")
        if date_str:
            try:
                date = timezone.datetime.strptime(date_str, "%Y-%m-%d").date()
            except ValueError:
                date = timezone.now().date()
        else:
            date = timezone.now().date()

        start = timezone.make_aware(timezone.datetime.combine(date, timezone.datetime.min.time()))
        end = timezone.make_aware(timezone.datetime.combine(date, timezone.datetime.max.time()))

        events = self.get_queryset().filter(start_time__lte=end, end_time__gte=start)
        if household_id:
            events = events.filter(household_id=household_id)
        return Response(CalendarEventListSerializer(events, many=True).data)

    @action(detail=False, methods=["get"])
    def agenda(self, request):
        start_str = request.query_params.get("start")
        end_str = request.query_params.get("end")
        household_id = request.query_params.get("household")

        if start_str:
            try:
                start_str = start_str.replace(' ', 'T')
                start = timezone.datetime.fromisoformat(start_str)
                if start.tzinfo is None:
                    start = timezone.make_aware(start)
            except (ValueError, AttributeError):
                start = timezone.now()
        else:
            start = timezone.now()

        if end_str:
            try:
                end_str = end_str.replace(' ', 'T')
                end = timezone.datetime.fromisoformat(end_str)
                if end.tzinfo is None:
                    end = timezone.make_aware(end)
            except (ValueError, AttributeError):
                end = start + timedelta(days=30)
        else:
            end = start + timedelta(days=30)

        events = self.get_queryset().filter(start_time__lt=end, end_time__gte=start)
        if household_id:
            events = events.filter(household_id=household_id)

        return Response(CalendarEventListSerializer(events, many=True).data)
