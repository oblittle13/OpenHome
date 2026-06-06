from django.db.models import Q
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters import rest_framework as filters
from django.utils import timezone

from .models import Task, RecurringRule
from .serializers import TaskSerializer, TaskCreateSerializer, TaskListSerializer, TaskCommentSerializer, RecurringRuleSerializer, UpcomingTaskSerializer
from openhome.apps.notifications.services import NotificationService
from openhome.apps.core.permissions import IsHouseholdMember


class TaskFilter(filters.FilterSet):
    status = filters.ChoiceFilter(choices=Task.StatusChoices.choices)
    priority = filters.ChoiceFilter(choices=Task.PriorityChoices.choices)
    household = filters.NumberFilter()
    assigned_to = filters.NumberFilter()
    due_date_from = filters.DateTimeFilter(field_name="due_date", lookup_expr="gte")
    due_date_to = filters.DateTimeFilter(field_name="due_date", lookup_expr="lte")
    overdue = filters.BooleanFilter(method="filter_overdue")
    search = filters.CharFilter(method="filter_search")

    class Meta:
        model = Task
        fields = ["status", "priority", "household", "assigned_to", "due_date_from", "due_date_to"]

    def filter_overdue(self, queryset, name, value):
        if value:
            return queryset.filter(due_date__lt=timezone.now()).exclude(status__in=[Task.StatusChoices.DONE, Task.StatusChoices.CANCELED])
        return queryset

    def filter_search(self, queryset, name, value):
        if value:
            return queryset.filter(Q(title__icontains=value) | Q(description__icontains=value))
        return queryset


class TaskViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsHouseholdMember]
    filterset_class = TaskFilter
    search_fields = ["title", "description"]
    ordering_fields = ["position", "due_date", "priority", "status", "created_at"]
    ordering = ["position", "-created_at"]

    def get_queryset(self):
        return Task.objects.filter(household__memberships__user=self.request.user).distinct()

    def get_serializer_class(self):
        if self.action == "create":
            return TaskCreateSerializer
        if self.action in ["list"]:
            return TaskListSerializer
        if self.action in ["upcoming", "due_today", "overdue"]:
            return UpcomingTaskSerializer
        return TaskSerializer

    def perform_create(self, serializer):
        data = serializer.validated_data
        create_recurring = data.pop("create_recurring", False)
        recurring_data = data.pop("recurring_data", None)

        task = serializer.save()

        if create_recurring and recurring_data:
            recurring_data["household"] = task.household
            recurring_data["created_by"] = self.request.user
            recurring_data["assigned_to"] = task.assigned_to
            recurring_data["start_date"] = task.due_date or timezone.now()
            rule = RecurringRule.objects.create(**recurring_data)
            task.recurring_rule = rule
            task.save()
        elif create_recurring and task.due_date:
            rule = RecurringRule.objects.create(
                household=task.household,
                title=task.title,
                description=task.description,
                frequency=RecurringRule.FrequencyChoices.MONTHLY,
                start_date=task.due_date,
                priority=task.priority,
                assigned_to=task.assigned_to,
                created_by=self.request.user,
            )
            task.recurring_rule = rule
            task.save()

        if task.assigned_to:
            NotificationService.notify_task_assigned(task, self.request.user)

    def perform_update(self, serializer):
        old_assigned = self.get_object().assigned_to
        task = serializer.save()
        if task.assigned_to and task.assigned_to != old_assigned:
            NotificationService.notify_task_assigned(task, self.request.user)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        task = self.get_object()
        task.complete()
        NotificationService.notify_task_completed(task, request.user)
        return Response(TaskSerializer(task).data)

    @action(detail=True, methods=["post"])
    def reopen(self, request, pk=None):
        task = self.get_object()
        task.reopen()
        return Response(TaskSerializer(task).data)

    @action(detail=False, methods=["get"])
    def due_today(self, request):
        today = timezone.now().date()
        tasks = self.get_queryset().filter(
            Q(due_date__date=today) | Q(is_recurring_instance=True, recurring_rule__is_active=True),
        ).exclude(status__in=[Task.StatusChoices.DONE, Task.StatusChoices.CANCELED])
        tasks = self.filter_queryset(tasks)
        page = self.paginate_queryset(tasks)
        if page is not None:
            return self.get_paginated_response(UpcomingTaskSerializer(page, many=True).data)
        return Response(UpcomingTaskSerializer(tasks, many=True).data)

    @action(detail=False, methods=["get"])
    def overdue(self, request):
        tasks = self.get_queryset().filter(due_date__lt=timezone.now()).exclude(status__in=[Task.StatusChoices.DONE, Task.StatusChoices.CANCELED])
        tasks = self.filter_queryset(tasks)
        page = self.paginate_queryset(tasks)
        if page is not None:
            return self.get_paginated_response(UpcomingTaskSerializer(page, many=True).data)
        return Response(UpcomingTaskSerializer(tasks, many=True).data)

    @action(detail=False, methods=["get"])
    def upcoming(self, request):
        days = int(request.query_params.get("days", 7))
        end_date = timezone.now() + timezone.timedelta(days=days)
        tasks = self.get_queryset().filter(due_date__gte=timezone.now(), due_date__lte=end_date).exclude(status__in=[Task.StatusChoices.DONE, Task.StatusChoices.CANCELED])
        tasks = self.filter_queryset(tasks)
        page = self.paginate_queryset(tasks)
        if page is not None:
            return self.get_paginated_response(UpcomingTaskSerializer(page, many=True).data)
        return Response(UpcomingTaskSerializer(tasks, many=True).data)

    @action(detail=True, methods=["post"])
    def add_comment(self, request, pk=None):
        task = self.get_object()
        serializer = TaskCommentSerializer(data=request.data)
        if serializer.is_valid():
            comment = serializer.save(task=task, author=request.user)
            NotificationService.notify_task_comment(task, comment, request.user)
            return Response(TaskCommentSerializer(comment).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=["get"])
    def comments(self, request, pk=None):
        task = self.get_object()
        return Response(TaskCommentSerializer(task.comments.all(), many=True).data)


class RecurringRuleViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsHouseholdMember]
    serializer_class = RecurringRuleSerializer
    filterset_fields = ["household", "frequency", "is_active"]

    def get_queryset(self):
        return RecurringRule.objects.filter(household__memberships__user=self.request.user).distinct().order_by("created_at")

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["post"])
    def generate_instances(self, request, pk=None):
        rule = self.get_object()
        from openhome.apps.tasks.services import RecurringTaskService
        instances = RecurringTaskService.generate_instances_for_rule(rule, days_ahead=30)
        return Response({"generated": len(instances), "instances": [str(i.id) for i in instances]})

    @action(detail=True, methods=["post"])
    def pause(self, request, pk=None):
        rule = self.get_object()
        rule.is_active = False
        rule.save()
        return Response(RecurringRuleSerializer(rule).data)

    @action(detail=True, methods=["post"])
    def resume(self, request, pk=None):
        rule = self.get_object()
        rule.is_active = True
        rule.save()
        return Response(RecurringRuleSerializer(rule).data)
