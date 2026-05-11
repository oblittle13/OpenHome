from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import DashboardUser, ErrorLog, URLHitLog, ActionLog


@admin.register(DashboardUser)
class DashboardUserAdmin(UserAdmin):
    list_display = ["username", "email", "is_active", "is_staff", "created_at"]
    list_filter = ["is_active", "is_staff"]
    search_fields = ["username", "email"]
    ordering = ["-created_at"]
    fieldsets = (
        (None, {"fields": ("username", "password")}),
        ("Info", {"fields": ("email",)}),
        ("Permissions", {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Dates", {"fields": ("last_login", "created_at")}),
    )
    add_fieldsets = ((None, {"classes": ("wide",), "fields": ("username", "email", "password1", "password2")}),)
    filter_horizontal = ["groups", "user_permissions"]


@admin.register(ErrorLog)
class ErrorLogAdmin(admin.ModelAdmin):
    list_display = ["id", "status_code", "error_type", "path", "user", "timestamp"]
    list_filter = ["status_code", "error_type", "timestamp"]
    search_fields = ["path", "error_message", "user__email", "user__username"]
    readonly_fields = ["timestamp", "method", "path", "status_code", "error_type", "error_message", "stack_trace", "user", "user_agent", "ip_address", "request_data", "response_data"]
    ordering = ["-timestamp"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(URLHitLog)
class URLHitLogAdmin(admin.ModelAdmin):
    list_display = ["id", "path", "method", "hit_count", "last_accessed"]
    list_filter = ["method", "last_accessed"]
    search_fields = ["path"]
    ordering = ["-hit_count"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(ActionLog)
class ActionLogAdmin(admin.ModelAdmin):
    list_display = ["id", "action_type", "description", "user", "timestamp"]
    list_filter = ["action_type", "timestamp"]
    search_fields = ["description", "user__email", "user__username"]
    ordering = ["-timestamp"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False