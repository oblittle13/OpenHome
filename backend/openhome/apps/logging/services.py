from django.utils import timezone
from django.utils.deprecation import MiddlewareMixin
from .models import ActiveSession


class SessionCleanupMiddleware(MiddlewareMixin):
    def process_request(self, request):
        return None

    def process_response(self, request, response):
        return response


def cleanup_inactive_sessions():
    from datetime import timedelta
    threshold = timezone.now() - timedelta(minutes=30)
    ActiveSession.objects.filter(last_activity__lt=threshold).delete()


def log_action(request, action_type, description, resource_type="", resource_id="", metadata=None, household=None):
    from .models import ActionLog

    user = None
    if hasattr(request, "user") and request.user.is_authenticated:
        user = request.user

    ip_address = None
    if hasattr(request, "META"):
        x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
        if x_forwarded_for:
            ip_address = x_forwarded_for.split(",")[0].strip()
        else:
            ip_address = request.META.get("REMOTE_ADDR")

    ActionLog.objects.create(
        timestamp=timezone.now(),
        action_type=action_type,
        description=description,
        user=user,
        household=household,
        resource_type=resource_type,
        resource_id=str(resource_id) if resource_id else "",
        metadata=metadata or {},
        ip_address=ip_address,
    )


def log_database_operation(operation, table_name, record_count, execution_time, success=True, error_message="", user=None):
    from .models import DatabaseLog

    DatabaseLog.objects.create(
        operation=operation,
        table_name=table_name,
        record_count=record_count,
        execution_time=execution_time,
        timestamp=timezone.now(),
        user=user,
        success=success,
        error_message=error_message,
    )