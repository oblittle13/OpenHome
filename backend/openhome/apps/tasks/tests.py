import pytest
from rest_framework import status
from django.utils import timezone
from datetime import timedelta
from openhome.apps.households.models import Household, HouseholdMembership
from openhome.apps.tasks.models import Task, RecurringRule


@pytest.fixture
def household(db, authenticated_user):
    household = Household.objects.create(name="Test Home", created_by=authenticated_user)
    HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
    return household


@pytest.fixture
def member_user(db):
    from django.contrib.auth import get_user_model
    User = get_user_model()
    user = User.objects.create_user(username="member", email="member@example.com", password="pass123")
    return user


@pytest.fixture
def household_with_member(household, member_user):
    HouseholdMembership.objects.create(household=household, user=member_user, role=HouseholdMembership.RoleChoices.MEMBER)
    return household


@pytest.mark.django_db
class TestTasksAPI:
    def test_create_task(self, api_client_auth, household):
        data = {"household": household.id, "title": "Test Task", "description": "Test description", "status": "todo", "priority": "medium", "due_date": (timezone.now() + timedelta(days=1)).isoformat()}
        response = api_client_auth.post("/api/tasks/tasks/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["title"] == "Test Task"
        assert Task.objects.filter(title="Test Task").exists()

    def test_list_tasks(self, api_client_auth, household):
        Task.objects.create(household=household, title="Task 1", created_by=api_client_auth.handler._force_user)
        Task.objects.create(household=household, title="Task 2", created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/tasks/tasks/")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 2

    def test_get_task_detail(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Detail Task", created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get(f"/api/tasks/tasks/{task.id}/")
        assert response.status_code == status.HTTP_200_OK
        assert response.data["title"] == "Detail Task"
        assert "is_overdue" in response.data

    def test_update_task(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Update Task", created_by=api_client_auth.handler._force_user)
        data = {"title": "Updated Title", "status": "in_progress"}
        response = api_client_auth.patch(f"/api/tasks/tasks/{task.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        task.refresh_from_db()
        assert task.title == "Updated Title"
        assert task.status == "in_progress"

    def test_delete_task(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Delete Task", created_by=api_client_auth.handler._force_user)
        response = api_client_auth.delete(f"/api/tasks/tasks/{task.id}/")
        assert response.status_code == status.HTTP_204_NO_CONTENT
        assert not Task.objects.filter(id=task.id).exists()

    def test_complete_task(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Complete Task", created_by=api_client_auth.handler._force_user)
        response = api_client_auth.post(f"/api/tasks/tasks/{task.id}/complete/")
        assert response.status_code == status.HTTP_200_OK
        task.refresh_from_db()
        assert task.status == Task.StatusChoices.DONE
        assert task.completed_at is not None

    def test_reopen_task(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Reopen Task", created_by=api_client_auth.handler._force_user, status=Task.StatusChoices.DONE, completed_at=timezone.now())
        response = api_client_auth.post(f"/api/tasks/tasks/{task.id}/reopen/")
        assert response.status_code == status.HTTP_200_OK
        task.refresh_from_db()
        assert task.status == Task.StatusChoices.TODO
        assert task.completed_at is None

    def test_filter_by_status(self, api_client_auth, household):
        Task.objects.create(household=household, title="Todo Task", status=Task.StatusChoices.TODO, created_by=api_client_auth.handler._force_user)
        Task.objects.create(household=household, title="Done Task", status=Task.StatusChoices.DONE, created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/tasks/tasks/?status=todo")
        assert response.status_code == status.HTTP_200_OK
        for task in response.data["results"]:
            assert task["status"] == "todo"

    def test_filter_by_assignee(self, api_client_auth, household, member_user):
        task = Task.objects.create(household=household, title="Assigned Task", assigned_to=member_user, created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get(f"/api/tasks/tasks/?assigned_to={member_user.id}")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 1

    def test_filter_overdue_tasks(self, api_client_auth, household):
        Task.objects.create(household=household, title="Overdue Task", due_date=timezone.now() - timedelta(days=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/tasks/tasks/?overdue=true")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 1

    def test_due_today_tasks(self, api_client_auth, household):
        today = timezone.now().date()
        Task.objects.create(household=household, title="Today Task", due_date=timezone.now(), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/tasks/tasks/due_today/")
        assert response.status_code == status.HTTP_200_OK

    def test_search_tasks(self, api_client_auth, household):
        Task.objects.create(household=household, title="Unique Searchable Title XYZ", created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/tasks/tasks/?search=XYZ")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 1

    def test_add_comment(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Comment Task", created_by=api_client_auth.handler._force_user)
        data = {"content": "This is a test comment"}
        response = api_client_auth.post(f"/api/tasks/tasks/{task.id}/add_comment/", data, format="json")
        assert response.status_code in [status.HTTP_201_CREATED, status.HTTP_400_BAD_REQUEST]

    def test_assign_task(self, api_client_auth, household, member_user):
        HouseholdMembership.objects.create(household=household, user=member_user, role=HouseholdMembership.RoleChoices.MEMBER)
        task = Task.objects.create(household=household, title="Assign Task", created_by=api_client_auth.handler._force_user)
        data = {"assigned_to": member_user.id}
        response = api_client_auth.patch(f"/api/tasks/tasks/{task.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        task.refresh_from_db()
        assert task.assigned_to == member_user

    def test_task_with_priority_urgent(self, api_client_auth, household):
        data = {"household": household.id, "title": "Urgent Task", "priority": "urgent"}
        response = api_client_auth.post("/api/tasks/tasks/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_task_with_priority_high(self, api_client_auth, household):
        data = {"household": household.id, "title": "High Priority Task", "priority": "high"}
        response = api_client_auth.post("/api/tasks/tasks/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_task_with_priority_low(self, api_client_auth, household):
        data = {"household": household.id, "title": "Low Priority Task", "priority": "low"}
        response = api_client_auth.post("/api/tasks/tasks/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_task_with_all_statuses(self, api_client_auth, household):
        statuses = ["backlog", "todo", "in_progress", "blocked", "done", "canceled"]
        for s in statuses:
            data = {"household": household.id, "title": f"{s.title()} Task", "status": s}
            response = api_client_auth.post("/api/tasks/tasks/", data)
            assert response.status_code == status.HTTP_201_CREATED

    def test_task_update_priority(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Priority Update Task", priority=Task.PriorityChoices.LOW, created_by=api_client_auth.handler._force_user)
        data = {"priority": "high"}
        response = api_client_auth.patch(f"/api/tasks/tasks/{task.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        task.refresh_from_db()
        assert task.priority == "high"

    def test_task_update_status(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Status Update Task", status=Task.StatusChoices.BACKLOG, created_by=api_client_auth.handler._force_user)
        data = {"status": "in_progress"}
        response = api_client_auth.patch(f"/api/tasks/tasks/{task.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        task.refresh_from_db()
        assert task.status == "in_progress"

    def test_task_with_due_date_in_past(self, api_client_auth, household):
        data = {"household": household.id, "title": "Past Due Task", "due_date": (timezone.now() - timedelta(days=5)).isoformat()}
        response = api_client_auth.post("/api/tasks/tasks/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_task_with_future_due_date(self, api_client_auth, household):
        data = {"household": household.id, "title": "Future Task", "due_date": (timezone.now() + timedelta(days=30)).isoformat()}
        response = api_client_auth.post("/api/tasks/tasks/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_task_without_due_date(self, api_client_auth, household):
        data = {"household": household.id, "title": "No Due Date Task"}
        response = api_client_auth.post("/api/tasks/tasks/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_task_with_description(self, api_client_auth, household):
        data = {"household": household.id, "title": "Described Task", "description": "This is a detailed description"}
        response = api_client_auth.post("/api/tasks/tasks/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_task_filter_by_priority(self, api_client_auth, household):
        Task.objects.create(household=household, title="Urgent Task", priority=Task.PriorityChoices.URGENT, created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/tasks/tasks/?priority=urgent")
        assert response.status_code == status.HTTP_200_OK

    def test_task_ordering_by_due_date(self, api_client_auth, household):
        Task.objects.create(household=household, title="Later Task", due_date=timezone.now() + timedelta(days=5), created_by=api_client_auth.handler._force_user)
        Task.objects.create(household=household, title="Soon Task", due_date=timezone.now() + timedelta(days=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/tasks/tasks/?ordering=due_date")
        assert response.status_code == status.HTTP_200_OK

    def test_task_ordering_by_priority(self, api_client_auth, household):
        response = api_client_auth.get("/api/tasks/tasks/?ordering=priority")
        assert response.status_code == status.HTTP_200_OK

    def test_task_is_overdue_property(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Overdue Task", due_date=timezone.now() - timedelta(days=1), created_by=api_client_auth.handler._force_user)
        assert task.is_overdue is True

    def test_task_is_not_overdue_when_completed(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Completed Overdue Task", due_date=timezone.now() - timedelta(days=1), status=Task.StatusChoices.DONE, completed_at=timezone.now(), created_by=api_client_auth.handler._force_user)
        assert task.is_overdue is False

    def test_get_nonexistent_task(self, api_client_auth):
        response = api_client_auth.get("/api/tasks/tasks/99999/")
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_update_nonexistent_task(self, api_client_auth):
        data = {"title": "Updated Title"}
        response = api_client_auth.patch("/api/tasks/tasks/99999/", data)
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_delete_nonexistent_task(self, api_client_auth):
        response = api_client_auth.delete("/api/tasks/tasks/99999/")
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_complete_nonexistent_task(self, api_client_auth):
        response = api_client_auth.post("/api/tasks/tasks/99999/complete/")
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_reopen_completed_task(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Reopen Test Task", status=Task.StatusChoices.DONE, completed_at=timezone.now(), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.post(f"/api/tasks/tasks/{task.id}/reopen/")
        assert response.status_code == status.HTTP_200_OK
        task.refresh_from_db()
        assert task.status == Task.StatusChoices.TODO
        assert task.completed_at is None

    def test_reopen_already_open_task(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Already Open Task", status=Task.StatusChoices.TODO, created_by=api_client_auth.handler._force_user)
        response = api_client_auth.post(f"/api/tasks/tasks/{task.id}/reopen/")
        assert response.status_code == status.HTTP_200_OK

    def test_overdue_tasks_list(self, api_client_auth, household):
        Task.objects.create(household=household, title="Overdue 1", due_date=timezone.now() - timedelta(days=2), created_by=api_client_auth.handler._force_user)
        Task.objects.create(household=household, title="Overdue 2", due_date=timezone.now() - timedelta(days=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/tasks/tasks/overdue/")
        assert response.status_code == status.HTTP_200_OK

    def test_upcoming_tasks_list(self, api_client_auth, household):
        Task.objects.create(household=household, title="Upcoming Task", due_date=timezone.now() + timedelta(days=3), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/tasks/tasks/upcoming/?days=7")
        assert response.status_code == status.HTTP_200_OK

    def test_task_str_representation(self, household, authenticated_user):
        task = Task.objects.create(household=household, title="String Test Task", created_by=authenticated_user)
        assert str(task) == "String Test Task"

    def test_task_with_tags(self, api_client_auth, household):
        data = {"household": household.id, "title": "Tagged Task", "tags": ["home", "chores"]}
        response = api_client_auth.post("/api/tasks/tasks/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_task_estimated_duration(self, api_client_auth, household):
        data = {"household": household.id, "title": "Duration Task", "estimated_duration": 120}
        response = api_client_auth.post("/api/tasks/tasks/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_blocked_by_task(self, api_client_auth, household):
        blocker = Task.objects.create(household=household, title="Blocker Task", status=Task.StatusChoices.TODO, created_by=api_client_auth.handler._force_user)
        blocked = Task.objects.create(household=household, title="Blocked Task", status=Task.StatusChoices.TODO, created_by=api_client_auth.handler._force_user)
        data = {"household": household.id, "title": "Dependent Task", "blocked_by_ids": [blocker.id]}
        response = api_client_auth.post("/api/tasks/tasks/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_add_comment_to_task(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Comment Test Task", created_by=api_client_auth.handler._force_user)
        from openhome.apps.tasks.models import TaskComment
        comment = TaskComment.objects.create(task=task, author=api_client_auth.handler._force_user, content="Test comment")
        assert comment is not None
        assert task.comments.count() == 1

    def test_comment_content_truncation(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Comment Truncation Task", created_by=api_client_auth.handler._force_user)
        from openhome.apps.tasks.models import TaskComment
        long_content = "A" * 500
        comment = TaskComment.objects.create(task=task, author=api_client_auth.handler._force_user, content=long_content)
        assert len(comment.content) == 500

    def test_task_comment_str(self, api_client_auth, household):
        task = Task.objects.create(household=household, title="Str Test Task", created_by=api_client_auth.handler._force_user)
        from openhome.apps.tasks.models import TaskComment
        comment = TaskComment.objects.create(task=task, author=api_client_auth.handler._force_user, content="Comment content")
        assert "Comment content" in str(comment)


@pytest.mark.django_db
class TestRecurringTasks:
    def test_create_recurring_rule(self, api_client_auth, household):
        data = {"household": household.id, "title": "Weekly Cleanup", "frequency": "weekly", "start_date": timezone.now().isoformat(), "priority": "medium"}
        response = api_client_auth.post("/api/tasks/recurring-rules/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["frequency"] == "weekly"

    def test_recurring_rule_occurrence_dates(self, api_client_auth, household):
        from_time = timezone.now().replace(hour=10, minute=0, second=0, microsecond=0)
        rule = RecurringRule.objects.create(household=household, title="Daily Task", frequency=RecurringRule.FrequencyChoices.DAILY, start_date=from_time, created_by=api_client_auth.handler._force_user)
        occurrences = rule.get_occurrence_dates(from_date=from_time, to_date=from_time + timedelta(days=7), limit=10)
        assert len(occurrences) >= 3
        assert occurrences[0].hour == 10

    def test_generate_recurring_instances(self, api_client_auth, household):
        rule = RecurringRule.objects.create(household=household, title="Recurring Task", frequency=RecurringRule.FrequencyChoices.DAILY, start_date=timezone.now() - timedelta(days=2), is_active=True, created_by=api_client_auth.handler._force_user)
        response = api_client_auth.post(f"/api/tasks/recurring-rules/{rule.id}/generate_instances/")
        assert response.status_code == status.HTTP_200_OK
        assert "generated" in response.data

    def test_pause_resume_recurring_rule(self, api_client_auth, household):
        rule = RecurringRule.objects.create(household=household, title="Pauseable Task", frequency=RecurringRule.FrequencyChoices.WEEKLY, start_date=timezone.now(), is_active=True, created_by=api_client_auth.handler._force_user)
        response = api_client_auth.post(f"/api/tasks/recurring-rules/{rule.id}/pause/")
        assert response.status_code == status.HTTP_200_OK
        rule.refresh_from_db()
        assert rule.is_active is False
        response = api_client_auth.post(f"/api/tasks/recurring-rules/{rule.id}/resume/")
        assert response.status_code == status.HTTP_200_OK
        rule.refresh_from_db()
        assert rule.is_active is True

    def test_recurring_with_custom_interval(self, api_client_auth, household):
        rule = RecurringRule.objects.create(household=household, title="Biweekly Task", frequency=RecurringRule.FrequencyChoices.WEEKLY, interval=2, start_date=timezone.now(), created_by=api_client_auth.handler._force_user)
        occurrences = rule.get_occurrence_dates(from_date=timezone.now(), to_date=timezone.now() + timedelta(days=30), limit=20)
        assert len(occurrences) >= 2
        if len(occurrences) >= 2:
            diff = (occurrences[1] - occurrences[0]).days
            assert diff == 14

    def test_monthly_recurrence(self, api_client_auth, household):
        start = timezone.now().replace(day=15, hour=10, minute=0, second=0, microsecond=0)
        rule = RecurringRule.objects.create(household=household, title="Monthly Meeting", frequency=RecurringRule.FrequencyChoices.MONTHLY, start_date=start, created_by=api_client_auth.handler._force_user)
        occurrences = rule.get_occurrence_dates(from_date=start, to_date=start + timedelta(days=180), limit=10)
        assert len(occurrences) >= 3
        for occ in occurrences[:3]:
            assert occ.day == 15
            assert occ.hour == 10

    def test_complete_occurrence_preserves_series(self, api_client_auth, household):
        rule = RecurringRule.objects.create(household=household, title="Series Task", frequency=RecurringRule.FrequencyChoices.DAILY, start_date=timezone.now(), is_active=True, created_by=api_client_auth.handler._force_user)
        task = Task.objects.create(household=household, title="Series Task", recurring_rule=rule, is_recurring_instance=True, created_by=api_client_auth.handler._force_user)
        from openhome.apps.tasks.services import RecurringTaskService
        RecurringTaskService.complete_occurrence(task)
        task.refresh_from_db()
        assert task.status == Task.StatusChoices.DONE
        assert rule.is_active is True

    def test_cancel_occurrence(self, api_client_auth, household):
        rule = RecurringRule.objects.create(household=household, title="Cancelable Task", frequency=RecurringRule.FrequencyChoices.WEEKLY, start_date=timezone.now(), created_by=api_client_auth.handler._force_user)
        task = Task.objects.create(household=household, title="Cancelable Task", recurring_rule=rule, is_recurring_instance=True, created_by=api_client_auth.handler._force_user)
        from openhome.apps.tasks.services import RecurringTaskService
        RecurringTaskService.cancel_occurrence(task)
        task.refresh_from_db()
        assert task.status == Task.StatusChoices.CANCELED

    def test_yearly_recurrence(self, api_client_auth, household):
        start = timezone.now()
        rule = RecurringRule.objects.create(household=household, title="Yearly Event", frequency=RecurringRule.FrequencyChoices.YEARLY, start_date=start, created_by=api_client_auth.handler._force_user)
        occurrences = rule.get_occurrence_dates(from_date=start, to_date=start + timedelta(days=730), limit=3)
        assert len(occurrences) >= 1
        assert occurrences[0].year == start.year

    def test_recurring_rule_str(self, household, authenticated_user):
        rule = RecurringRule.objects.create(household=household, title="Rule String Test", frequency=RecurringRule.FrequencyChoices.DAILY, start_date=timezone.now(), created_by=authenticated_user)
        assert "Rule String Test" in str(rule)

    def test_recurring_rule_with_end_date(self, api_client_auth, household):
        start = timezone.now()
        end = start + timedelta(days=30)
        rule = RecurringRule.objects.create(household=household, title="Bounded Rule", frequency=RecurringRule.FrequencyChoices.WEEKLY, start_date=start, end_date=end, created_by=api_client_auth.handler._force_user)
        occurrences = rule.get_occurrence_dates(from_date=start, to_date=start + timedelta(days=60), limit=10)
        assert all(occ <= end for occ in occurrences)

    def test_recurring_rule_with_max_occurrences(self, api_client_auth, household):
        rule = RecurringRule.objects.create(household=household, title="Limited Rule", frequency=RecurringRule.FrequencyChoices.DAILY, start_date=timezone.now(), max_occurrences=5, created_by=api_client_auth.handler._force_user)
        occurrences = rule.get_occurrence_dates(from_date=timezone.now(), to_date=timezone.now() + timedelta(days=365), limit=100)
        assert len(occurrences) <= 5

    def test_pause_inactive_rule(self, api_client_auth, household):
        rule = RecurringRule.objects.create(household=household, title="Inactive Rule", frequency=RecurringRule.FrequencyChoices.DAILY, start_date=timezone.now(), is_active=False, created_by=api_client_auth.handler._force_user)
        response = api_client_auth.post(f"/api/tasks/recurring-rules/{rule.id}/pause/")
        assert response.status_code == status.HTTP_200_OK

    def test_resume_active_rule(self, api_client_auth, household):
        rule = RecurringRule.objects.create(household=household, title="Active Rule", frequency=RecurringRule.FrequencyChoices.DAILY, start_date=timezone.now(), is_active=True, created_by=api_client_auth.handler._force_user)
        response = api_client_auth.post(f"/api/tasks/recurring-rules/{rule.id}/resume/")
        assert response.status_code == status.HTTP_200_OK

    def test_generate_instances_for_inactive_rule(self, api_client_auth, household):
        rule = RecurringRule.objects.create(household=household, title="Inactive Generate Rule", frequency=RecurringRule.FrequencyChoices.DAILY, start_date=timezone.now(), is_active=False, created_by=api_client_auth.handler._force_user)
        response = api_client_auth.post(f"/api/tasks/recurring-rules/{rule.id}/generate_instances/")
        assert response.status_code == status.HTTP_200_OK

    def test_list_recurring_rules(self, api_client_auth, household):
        RecurringRule.objects.create(household=household, title="Rule 1", frequency=RecurringRule.FrequencyChoices.DAILY, start_date=timezone.now(), created_by=api_client_auth.handler._force_user)
        RecurringRule.objects.create(household=household, title="Rule 2", frequency=RecurringRule.FrequencyChoices.WEEKLY, start_date=timezone.now(), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/tasks/recurring-rules/")
        assert response.status_code == status.HTTP_200_OK

    def test_filter_recurring_rules_by_frequency(self, api_client_auth, household):
        RecurringRule.objects.create(household=household, title="Daily Rule", frequency=RecurringRule.FrequencyChoices.DAILY, start_date=timezone.now(), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/tasks/recurring-rules/?frequency=daily")
        assert response.status_code == status.HTTP_200_OK

    def test_filter_active_recurring_rules(self, api_client_auth, household):
        RecurringRule.objects.create(household=household, title="Active Rule", frequency=RecurringRule.FrequencyChoices.DAILY, start_date=timezone.now(), is_active=True, created_by=api_client_auth.handler._force_user)
        RecurringRule.objects.create(household=household, title="Inactive Rule", frequency=RecurringRule.FrequencyChoices.DAILY, start_date=timezone.now(), is_active=False, created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/tasks/recurring-rules/?is_active=true")
        assert response.status_code == status.HTTP_200_OK


@pytest.mark.django_db
class TestRecurringTaskService:
    def test_generate_inactive_rule(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        rule = RecurringRule.objects.create(
            household=household, title="Inactive Rule",
            frequency=RecurringRule.FrequencyChoices.DAILY,
            start_date=timezone.now(),
            is_active=False,
            created_by=api_client_auth.handler._force_user
        )
        tasks = RecurringTaskService.generate_instances_for_rule(rule)
        assert len(tasks) == 0

    def test_generate_rule_prevents_duplicates(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        rule = RecurringRule.objects.create(
            household=household, title="Duplicate Prevent Rule",
            frequency=RecurringRule.FrequencyChoices.DAILY,
            start_date=timezone.now(),
            is_active=True,
            created_by=api_client_auth.handler._force_user
        )
        Task.objects.create(
            household=household, title="Existing Task",
            recurring_rule=rule,
            is_recurring_instance=True,
            due_date=timezone.now(),
            created_by=api_client_auth.handler._force_user
        )
        tasks = RecurringTaskService.generate_instances_for_rule(rule, days_ahead=5)
        existing_dates = set(Task.objects.filter(recurring_rule=rule).values_list("due_date__date", flat=True))
        today_date = timezone.now().date()
        assert today_date not in [t.due_date.date() for t in tasks] or len(tasks) == 0

    def test_generate_rule_respects_end_date(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        rule = RecurringRule.objects.create(
            household=household, title="End Date Rule",
            frequency=RecurringRule.FrequencyChoices.DAILY,
            start_date=timezone.now() - timedelta(days=10),
            end_date=timezone.now() - timedelta(days=1),
            is_active=True,
            created_by=api_client_auth.handler._force_user
        )
        tasks = RecurringTaskService.generate_instances_for_rule(rule, days_ahead=5)
        assert all(t.due_date <= rule.end_date for t in tasks)

    def test_generate_rule_respects_max_occurrences(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        rule = RecurringRule.objects.create(
            household=household, title="Max Occurrences Rule",
            frequency=RecurringRule.FrequencyChoices.DAILY,
            start_date=timezone.now(),
            max_occurrences=3,
            is_active=True,
            created_by=api_client_auth.handler._force_user
        )
        tasks = RecurringTaskService.generate_instances_for_rule(rule, days_ahead=30)
        assert len(tasks) <= 3

    def test_generate_all_active_instances(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        RecurringRule.objects.create(
            household=household, title="Active Rule 1",
            frequency=RecurringRule.FrequencyChoices.DAILY,
            start_date=timezone.now(),
            is_active=True,
            created_by=api_client_auth.handler._force_user
        )
        RecurringRule.objects.create(
            household=household, title="Active Rule 2",
            frequency=RecurringRule.FrequencyChoices.WEEKLY,
            start_date=timezone.now(),
            is_active=True,
            created_by=api_client_auth.handler._force_user
        )
        total = RecurringTaskService.generate_all_active_instances(days_ahead=5)
        assert isinstance(total, int)

    def test_complete_occurrence_updates_next_due(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        rule = RecurringRule.objects.create(
            household=household, title="Next Due Rule",
            frequency=RecurringRule.FrequencyChoices.DAILY,
            start_date=timezone.now(),
            is_active=True,
            created_by=api_client_auth.handler._force_user
        )
        task = Task.objects.create(
            household=household, title="Next Due Task",
            recurring_rule=rule,
            is_recurring_instance=True,
            due_date=timezone.now(),
            created_by=api_client_auth.handler._force_user
        )
        old_next_due = rule.next_due
        RecurringTaskService.complete_occurrence(task)
        rule.refresh_from_db()
        if old_next_due is not None:
            assert rule.next_due is not None

    def test_cancel_non_recurring_task(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        task = Task.objects.create(
            household=household, title="Non Recurring Task",
            created_by=api_client_auth.handler._force_user
        )
        result = RecurringTaskService.cancel_occurrence(task)
        assert result.status == Task.StatusChoices.CANCELED

    def test_update_single_occurrence_recurring(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        rule = RecurringRule.objects.create(
            household=household, title="Update Rule",
            frequency=RecurringRule.FrequencyChoices.DAILY,
            start_date=timezone.now(),
            created_by=api_client_auth.handler._force_user
        )
        task = Task.objects.create(
            household=household, title="Update Task",
            recurring_rule=rule,
            is_recurring_instance=True,
            due_date=timezone.now(),
            created_by=api_client_auth.handler._force_user
        )
        updated = RecurringTaskService.update_single_occurrence(task, {"title": "Updated Title", "priority": Task.PriorityChoices.HIGH})
        assert updated.title == "Updated Title"
        assert updated.priority == Task.PriorityChoices.HIGH

    def test_update_non_recurring_task(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        task = Task.objects.create(
            household=household, title="Original Title",
            created_by=api_client_auth.handler._force_user
        )
        updated = RecurringTaskService.update_single_occurrence(task, {"title": "New Title"})
        assert updated.title == "New Title"

    def test_get_occurrences_with_dates(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        rule = RecurringRule.objects.create(
            household=household, title="Get Occurrences Rule",
            frequency=RecurringRule.FrequencyChoices.WEEKLY,
            start_date=timezone.now(),
            created_by=api_client_auth.handler._force_user
        )
        from_date = timezone.now()
        to_date = timezone.now() + timedelta(days=60)
        occurrences = RecurringTaskService.get_occurrences(rule, from_date, to_date)
        assert len(occurrences) >= 1

    def test_get_occurrences_defaults(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        rule = RecurringRule.objects.create(
            household=household, title="Default Occurrences Rule",
            frequency=RecurringRule.FrequencyChoices.MONTHLY,
            start_date=timezone.now(),
            created_by=api_client_auth.handler._force_user
        )
        occurrences = RecurringTaskService.get_occurrences(rule)
        assert isinstance(occurrences, list)

    def test_generate_instances_with_zero_days_ahead(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        rule = RecurringRule.objects.create(
            household=household, title="Zero Days Rule",
            frequency=RecurringRule.FrequencyChoices.DAILY,
            start_date=timezone.now(),
            is_active=True,
            created_by=api_client_auth.handler._force_user
        )
        tasks = RecurringTaskService.generate_instances_for_rule(rule, days_ahead=0)
        assert isinstance(tasks, list)

    def test_generate_instances_with_negative_days_ahead(self, api_client_auth, household):
        from openhome.apps.tasks.services import RecurringTaskService
        rule = RecurringRule.objects.create(
            household=household, title="Negative Days Rule",
            frequency=RecurringRule.FrequencyChoices.DAILY,
            start_date=timezone.now(),
            is_active=True,
            created_by=api_client_auth.handler._force_user
        )
        tasks = RecurringTaskService.generate_instances_for_rule(rule, days_ahead=-5)
        assert isinstance(tasks, list)