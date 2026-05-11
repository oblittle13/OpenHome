from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.mixins import LoginRequiredMixin
from django.db.models import Count, Sum, Avg, Max, Min, F, Q
from django.http import JsonResponse
from django.shortcuts import render, redirect
from django.utils import timezone
from django.views import View
from rest_framework import serializers, viewsets, status
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.response import Response
from datetime import timedelta
from .models import DashboardUser, ErrorLog, URLHitLog, ActionLog, ActiveSession, DatabaseLog


class DashboardUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = DashboardUser
        fields = ["id", "username", "email", "is_active", "is_staff", "created_at", "last_login"]
        read_only_fields = ["id", "created_at", "last_login"]


class DashboardUserViewSet(viewsets.ModelViewSet):
    queryset = DashboardUser.objects.all()
    serializer_class = DashboardUserSerializer
    permission_classes = [IsAdminUser]

    def get_queryset(self):
        return DashboardUser.objects.order_by("-created_at")

    def create(self, request, *args, **kwargs):
        password = request.data.get("password")
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = DashboardUser.objects.create_user(
            username=serializer.validated_data["username"],
            email=serializer.validated_data.get("email", ""),
            password=password,
        )
        if serializer.validated_data.get("is_active") is False:
            user.is_active = False
            user.save(update_fields=["is_active"])
        if serializer.validated_data.get("is_staff"):
            user.is_staff = True
            user.save(update_fields=["is_staff"])
        headers = self.get_success_headers(serializer.data)
        return Response(self.get_serializer(user).data, status=status.HTTP_201_CREATED, headers=headers)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        password = request.data.get("password")
        if password:
            instance.set_password(password)
            instance.save(update_fields=["password"])
        if "is_active" in serializer.validated_data:
            instance.is_active = serializer.validated_data["is_active"]
            instance.save(update_fields=["is_active"])
        if "is_staff" in serializer.validated_data:
            instance.is_staff = serializer.validated_data["is_staff"]
            instance.save(update_fields=["is_staff"])
        if "email" in serializer.validated_data:
            instance.email = serializer.validated_data["email"]
            instance.save(update_fields=["email"])
        return Response(self.get_serializer(instance).data)


class DashboardLoginRequiredMixin(LoginRequiredMixin):
    def dispatch(self, request, *args, **kwargs):
        if not request.user.is_authenticated or not isinstance(request.user, DashboardUser):
            return redirect("login")
        return super().dispatch(request, *args, **kwargs)


class DashboardLoginView(View):
    template_name = "logging/login.html"

    def get(self, request):
        if request.user.is_authenticated and isinstance(request.user, DashboardUser):
            from django.shortcuts import redirect
            return redirect("dashboard")
        return render(request, self.template_name)

    def post(self, request):
        username = request.POST.get("username")
        password = request.POST.get("password")
        user = authenticate(request, username=username, password=password)
        if user and isinstance(user, DashboardUser):
            login(request, user)
            from django.shortcuts import redirect
            return redirect("dashboard")
        return render(request, self.template_name, {"error": "Invalid credentials"})


class DashboardLogoutView(View):
    def post(self, request):
        logout(request)
        from django.shortcuts import redirect
        return redirect("login")


class ErrorDashboardView(DashboardLoginRequiredMixin, View):
    template_name = "logging/dashboard.html"

    def get(self, request):
        now = timezone.now()
        today = now.date()
        yesterday = today - timedelta(days=1)
        last_7_days = today - timedelta(days=7)
        last_30_days = today - timedelta(days=30)

        error_stats = self.get_error_stats(now, today, yesterday, last_7_days, last_30_days)
        url_stats = self.get_url_stats(last_7_days, last_30_days)
        action_stats = self.get_action_stats(last_7_days, last_30_days)
        recent_errors = self.get_recent_errors()
        top_urls = self.get_top_urls()
        active_sessions = self.get_active_sessions()
        database_stats = self.get_database_stats()
        error_by_type = self.get_error_by_type()
        error_timeline = self.get_error_timeline()
        status_code_distribution = self.get_status_code_distribution()

        context = {
            "error_stats": error_stats,
            "url_stats": url_stats,
            "action_stats": action_stats,
            "recent_errors": recent_errors,
            "top_urls": top_urls,
            "active_sessions": active_sessions,
            "database_stats": database_stats,
            "error_by_type": error_by_type,
            "error_timeline": error_timeline,
            "status_code_distribution": status_code_distribution,
        }

        return render(request, self.template_name, context)

    def get_error_stats(self, now, today, yesterday, last_7_days, last_30_days):
        total_errors = ErrorLog.objects.count()
        errors_today = ErrorLog.objects.filter(timestamp__date=today).count()
        errors_yesterday = ErrorLog.objects.filter(timestamp__date=yesterday).count()
        errors_7_days = ErrorLog.objects.filter(timestamp__date__gte=last_7_days).count()
        errors_30_days = ErrorLog.objects.filter(timestamp__date__gte=last_30_days).count()
        unresolved_errors = ErrorLog.objects.filter(resolved=False).count()
        resolved_today = ErrorLog.objects.filter(resolved=True, resolved_at__date=today).count()

        error_rate = round((errors_today / max(1, URLHitLog.objects.filter(last_accessed__date=today).count())) * 100, 2)

        return {
            "total": total_errors,
            "today": errors_today,
            "yesterday": errors_yesterday,
            "last_7_days": errors_7_days,
            "last_30_days": errors_30_days,
            "unresolved": unresolved_errors,
            "resolved_today": resolved_today,
            "error_rate": error_rate,
        }

    def get_url_stats(self, last_7_days, last_30_days):
        total_hits = URLHitLog.objects.aggregate(total=Sum("hit_count"))["total"] or 0
        hits_today = URLHitLog.objects.filter(last_accessed__date=timezone.now().date()).aggregate(
            total=Sum("hit_count"), count=Count("id")
        )

        avg_response = URLHitLog.objects.filter(last_accessed__date__gte=last_7_days).aggregate(
            avg=Avg("avg_response_time")
        )["avg"] or 0

        total_errors = URLHitLog.objects.filter(last_accessed__date__gte=last_7_days).aggregate(
            total=Sum("error_count")
        )["total"] or 0

        return {
            "total_hits": total_hits,
            "unique_urls": hits_today["count"],
            "avg_response_time": round(avg_response, 2),
            "total_errors_7d": total_errors,
        }

    def get_action_stats(self, last_7_days, last_30_days):
        total_actions = ActionLog.objects.count()
        actions_today = ActionLog.objects.filter(timestamp__date=timezone.now().date()).count()
        actions_7d = ActionLog.objects.filter(timestamp__date__gte=last_7_days).count()
        actions_30d = ActionLog.objects.filter(timestamp__date__gte=last_30_days).count()

        top_actions = ActionLog.objects.values("action_type").annotate(
            count=Count("id")
        ).order_by("-count")[:5]

        return {
            "total": total_actions,
            "today": actions_today,
            "last_7_days": actions_7d,
            "last_30_days": actions_30d,
            "top_actions": list(top_actions),
        }

    def get_recent_errors(self):
        return ErrorLog.objects.select_related("user").order_by("-timestamp")[:50]

    def get_top_urls(self):
        return URLHitLog.objects.order_by("-hit_count")[:20]

    def get_active_sessions(self):
        threshold = timezone.now() - timedelta(minutes=30)
        sessions = ActiveSession.objects.select_related("user").filter(
            last_activity__gte=threshold
        ).order_by("-last_activity")

        return {
            "count": sessions.count(),
            "sessions": sessions[:20],
        }

    def get_database_stats(self):
        stats = DatabaseLog.objects.aggregate(
            total_operations=Count("id"),
            total_records=Sum("record_count"),
            avg_execution=Avg("execution_time"),
            total_errors=Count("id", filter=Q(success=False)),
        )

        recent_operations = DatabaseLog.objects.order_by("-timestamp")[:20]

        return {
            "total_operations": stats["total_operations"] or 0,
            "total_records": stats["total_records"] or 0,
            "avg_execution": round(stats["avg_execution"] or 0, 3),
            "total_errors": stats["total_errors"] or 0,
            "recent_operations": list(recent_operations.values(
                "operation", "table_name", "record_count", "execution_time", "success", "timestamp"
            )),
        }

    def get_error_by_type(self):
        return list(ErrorLog.objects.values("error_type").annotate(
            count=Count("id")
        ).order_by("-count")[:10])

    def get_error_timeline(self):
        now = timezone.now()
        timeline = []
        for i in range(24, -1, -1):
            hour_start = now - timedelta(hours=i)
            hour_end = hour_start + timedelta(hours=1)
            count = ErrorLog.objects.filter(
                timestamp__gte=hour_start,
                timestamp__lt=hour_end
            ).count()
            label = hour_start.strftime("%H:00")
            timeline.append({"label": label, "count": count})
        return timeline

    def get_status_code_distribution(self):
        distribution = ErrorLog.objects.values("status_code").annotate(
            count=Count("id")
        ).order_by("status_code")

        total = ErrorLog.objects.count() or 1
        result = []
        for item in distribution:
            result.append({
                "status_code": item["status_code"],
                "count": item["count"],
                "percentage": round((item["count"] / total) * 100, 1),
            })
        return result


def require_dashboard_user(view_func):
    def wrapper(request, *args, **kwargs):
        if not request.user.is_authenticated or not isinstance(request.user, DashboardUser):
            return JsonResponse({"error": "Unauthorized"}, status=401)
        return view_func(request, *args, **kwargs)
    return wrapper


@require_dashboard_user
def mark_error_resolved(request, error_id):
    if request.method == "POST":
        try:
            error = ErrorLog.objects.get(id=error_id)
            error.mark_resolved()
            return JsonResponse({"success": True})
        except ErrorLog.DoesNotExist:
            return JsonResponse({"error": "Not found"}, status=404)
    return JsonResponse({"error": "Method not allowed"}, status=405)


@require_dashboard_user
def get_error_detail(request, error_id):
    try:
        error = ErrorLog.objects.get(id=error_id)
        return JsonResponse({
            "id": error.id,
            "timestamp": error.timestamp.isoformat(),
            "method": error.method,
            "path": error.path,
            "status_code": error.status_code,
            "error_type": error.error_type,
            "error_message": error.error_message,
            "stack_trace": error.stack_trace,
            "user": error.user.username if error.user else None,
            "user_agent": error.user_agent,
            "ip_address": error.ip_address,
            "request_data": error.request_data,
            "resolved": error.resolved,
            "resolved_at": error.resolved_at.isoformat() if error.resolved_at else None,
        })
    except ErrorLog.DoesNotExist:
        return JsonResponse({"error": "Not found"}, status=404)