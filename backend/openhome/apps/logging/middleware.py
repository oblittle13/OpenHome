import sys
import traceback
import time
import logging
from django.conf import settings
from django.utils import timezone
from django.utils.deprecation import MiddlewareMixin
from django.http import JsonResponse
from .models import ErrorLog, URLHitLog, ActiveSession, DashboardUser

logger = logging.getLogger(__name__)


def get_dashboard_user_model():
    return DashboardUser


class ErrorLoggingMiddleware(MiddlewareMixin):
    def process_exception(self, request, exception):
        exc_type = type(exception).__name__
        exc_message = str(exception)
        exc_traceback = "".join(traceback.format_exception(*sys.exc_info()))

        status_code = 500
        if hasattr(exception, "status_code"):
            status_code = exception.status_code

        user = None
        if hasattr(request, "user") and request.user.is_authenticated and not isinstance(request.user, DashboardUser):
            user = request.user

        ip_address = self.get_client_ip(request)
        user_agent = request.META.get("HTTP_USER_AGENT", "")[:500]

        request_data = self.sanitize_request_data(request)

        ErrorLog.objects.create(
            timestamp=timezone.now(),
            method=request.method,
            path=request.path,
            status_code=status_code,
            error_type=exc_type,
            error_message=exc_message,
            stack_trace=exc_traceback,
            user=user,
            user_agent=user_agent,
            ip_address=ip_address,
            request_data=request_data,
        )

        if request.path.startswith("/api/"):
            return JsonResponse({"error": exc_type, "message": exc_message}, status=status_code)

        return None

    def get_client_ip(self, request):
        x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
        if x_forwarded_for:
            ip = x_forwarded_for.split(",")[0].strip()
        else:
            ip = request.META.get("REMOTE_ADDR")
        return ip

    def sanitize_request_data(self, request):
        sensitive_fields = {"password", "secret", "token", "authorization", "api_key", "apikey", "access_token"}
        data = {}

        if hasattr(request, "GET"):
            get_params = dict(request.GET)
            for key in sensitive_fields:
                if key in get_params:
                    get_params[key] = "[REDACTED]"
            data["GET"] = get_params

        if hasattr(request, "POST"):
            post_params = dict(request.POST)
            for key in list(post_params.keys()):
                if any(s in key.lower() for s in sensitive_fields):
                    post_params[key] = "[REDACTED]"
                else:
                    value = post_params[key]
                    if isinstance(value, list) and len(value) > 0:
                        post_params[key] = value[0][:500] if len(str(value[0])) > 500 else value[0]
                    elif isinstance(value, str) and len(value) > 500:
                        post_params[key] = value[:500]
            data["POST"] = post_params

        return data


class URLHitLoggingMiddleware(MiddlewareMixin):
    def process_request(self, request):
        request._start_time = time.time()
        return None

    def process_response(self, request, response):
        start_time = getattr(request, "_start_time", None)
        response_time = 0.0

        if start_time:
            response_time = (time.time() - start_time) * 1000

        is_error = response.status_code >= 400

        self.record_url_hit(request, response_time, is_error)

        if response.status_code == 404 and not request.path.startswith("/admin/") and not request.path.startswith("/api/"):
            ErrorLog.objects.create(
                timestamp=timezone.now(),
                method=request.method,
                path=request.path,
                status_code=404,
                error_type="NotFound",
                error_message=f"Page not found: {request.path}",
                user_agent=request.META.get("HTTP_USER_AGENT", "")[:500],
                ip_address=self.get_client_ip(request),
            )

        return response

    def record_url_hit(self, request, response_time, is_error):
        if request.path.startswith("/admin/") or request.path.startswith("/static/") or request.path.startswith("/media/"):
            return

        url_log, created = URLHitLog.objects.get_or_create(
            path=request.path,
            method=request.method,
            defaults={
                "hit_count": 0,
                "avg_response_time": 0,
                "total_response_time": 0,
                "min_response_time": response_time,
                "max_response_time": response_time,
                "error_count": 1 if is_error else 0,
                "last_accessed": timezone.now(),
                "first_accessed": timezone.now(),
            }
        )

        if not created:
            url_log.record_hit(response_time, is_error)

    def get_client_ip(self, request):
        x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
        if x_forwarded_for:
            ip = x_forwarded_for.split(",")[0].strip()
        else:
            ip = request.META.get("REMOTE_ADDR")
        return ip


class SessionTrackingMiddleware(MiddlewareMixin):
    def process_request(self, request):
        if not hasattr(request, "user") or not request.user.is_authenticated:
            return None
        if isinstance(request.user, get_dashboard_user_model()):
            return None

        ip_address = self.get_client_ip(request)
        user_agent = request.META.get("HTTP_USER_AGENT", "")[:500]

        ActiveSession.objects.update_or_create(
            user=request.user,
            defaults={
                "ip_address": ip_address,
                "user_agent": user_agent,
                "last_activity": timezone.now(),
            }
        )
        return None

    def get_client_ip(self, request):
        x_forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR")
        if x_forwarded_for:
            ip = x_forwarded_for.split(",")[0].strip()
        else:
            ip = request.META.get("REMOTE_ADDR")
        return ip