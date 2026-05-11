from django.utils import timezone
from datetime import timedelta
from .models import Task, RecurringRule


class RecurringTaskService:
    @staticmethod
    def generate_instances_for_rule(rule, days_ahead=30):
        if not rule.is_active:
            return []

        to_date = timezone.now() + timedelta(days=days_ahead)
        existing_dates = set(Task.objects.filter(recurring_rule=rule).values_list("due_date__date", flat=True))

        occurrences = rule.get_occurrence_dates(from_date=timezone.now(), to_date=to_date, limit=100)
        new_tasks = []

        for occurrence in occurrences:
            if occurrence.date() in existing_dates:
                continue
            if rule.end_date and occurrence > rule.end_date:
                break
            if rule.max_occurrences and rule.tasks.count() + len(new_tasks) >= rule.max_occurrences:
                break

            task = Task.objects.create(
                household=rule.household,
                title=rule.title,
                description=rule.description,
                priority=rule.priority,
                assigned_to=rule.assigned_to,
                created_by=rule.created_by,
                due_date=occurrence,
                status=Task.StatusChoices.TODO,
                is_recurring_instance=True,
                recurring_rule=rule,
            )
            new_tasks.append(task)
            existing_dates.add(occurrence.date())

        if new_tasks:
            rule.last_generated_at = timezone.now()
            rule.next_due = rule.get_next_occurrence()
            rule.save(update_fields=["last_generated_at", "next_due"])

        return new_tasks

    @staticmethod
    def generate_all_active_instances(days_ahead=30):
        rules = RecurringRule.objects.filter(is_active=True)
        total_generated = 0
        for rule in rules:
            generated = RecurringTaskService.generate_instances_for_rule(rule, days_ahead)
            total_generated += len(generated)
        return total_generated

    @staticmethod
    def complete_occurrence(task, request_user=None):
        if not task.recurring_rule:
            task.complete()
            return task

        rule = task.recurring_rule
        task.complete()

        next_due = rule.get_next_occurrence(from_date=(task.due_date or timezone.now()) + timedelta(days=1))
        if next_due:
            rule.next_due = next_due
            rule.save(update_fields=["next_due"])

        return task

    @staticmethod
    def cancel_occurrence(task):
        task.status = Task.StatusChoices.CANCELED
        task.completed_at = timezone.now()
        task.save()
        return task

    @staticmethod
    def update_single_occurrence(task, data):
        if task.is_recurring_instance and task.recurring_rule:
            recurring_rule = task.recurring_rule
            task.title = data.get("title", task.title)
            task.description = data.get("description", task.description)
            task.priority = data.get("priority", task.priority)
            task.assigned_to = data.get("assigned_to", task.assigned_to)
            task.due_date = data.get("due_date", task.due_date)
            task.status = data.get("status", task.status)
            task.save()
        else:
            for key, value in data.items():
                setattr(task, key, value)
            task.save()
        return task

    @staticmethod
    def get_occurrences(rule, from_date=None, to_date=None):
        if not from_date:
            from_date = timezone.now()
        if not to_date:
            to_date = from_date + timedelta(days=365)
        return rule.get_occurrence_dates(from_date=from_date, to_date=to_date)