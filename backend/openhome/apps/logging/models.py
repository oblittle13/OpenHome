from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class DashboardUserManager(BaseUserManager):
    def create_user(self, username, password=None, **extra_fields):
        if not username:
            raise ValueError("Username is required")
        user = self.model(username=username, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, username, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        return self.create_user(username, password, **extra_fields)


class DashboardUser(AbstractBaseUser, PermissionsMixin):
    username = models.CharField(max_length=150, unique=True)
    email = models.EmailField(blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    last_login = models.DateTimeField(null=True, blank=True)

    groups = models.ManyToManyField(
        "auth.Group",
        verbose_name="groups",
        blank=True,
        help_text="Groups this user belongs to.",
        related_name="dashboard_users",
        related_query_name="dashboard_user",
    )
    user_permissions = models.ManyToManyField(
        "auth.Permission",
        verbose_name="user permissions",
        blank=True,
        help_text="Specific permissions for this user.",
        related_name="dashboard_users",
        related_query_name="dashboard_user",
    )

    objects = DashboardUserManager()

    USERNAME_FIELD = "username"
    REQUIRED_FIELDS = []

    class Meta:
        db_table = "dashboard_users"
        verbose_name = "dashboard user"
        verbose_name_plural = "dashboard users"

    def __str__(self):
        return self.username


class ErrorLog(models.Model):
    timestamp = models.DateTimeField(default=timezone.now, db_index=True)
    method = models.CharField(max_length=10)
    path = models.CharField(max_length=500, db_index=True)
    status_code = models.IntegerField(db_index=True)
    error_type = models.CharField(max_length=200, db_index=True)
    error_message = models.TextField()
    stack_trace = models.TextField(blank=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="error_logs")
    user_agent = models.TextField(blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    request_data = models.JSONField(default=dict, blank=True)
    response_data = models.JSONField(default=dict, blank=True)
    resolved = models.BooleanField(default=False)
    resolved_at = models.DateTimeField(null=True, blank=True)
    resolved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="resolved_errors")

    class Meta:
        db_table = "error_logs"
        verbose_name = "error log"
        verbose_name_plural = "error logs"
        ordering = ["-timestamp"]
        indexes = [
            models.Index(fields=["-timestamp"]),
            models.Index(fields=["status_code", "-timestamp"]),
            models.Index(fields=["error_type", "-timestamp"]),
            models.Index(fields=["path", "-timestamp"]),
        ]

    def __str__(self):
        return f"{self.error_type} at {self.path} ({self.status_code})"

    def mark_resolved(self, user=None):
        self.resolved = True
        self.resolved_at = timezone.now()
        if user:
            self.resolved_by = user
        self.save(update_fields=["resolved", "resolved_at", "resolved_by"])


class URLHitLog(models.Model):
    path = models.CharField(max_length=500, db_index=True)
    method = models.CharField(max_length=10)
    hit_count = models.BigIntegerField(default=0)
    avg_response_time = models.FloatField(default=0.0)
    total_response_time = models.FloatField(default=0.0)
    min_response_time = models.FloatField(default=0.0)
    max_response_time = models.FloatField(default=0.0)
    error_count = models.BigIntegerField(default=0)
    last_accessed = models.DateTimeField(default=timezone.now)
    first_accessed = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "url_hit_logs"
        verbose_name = "url hit log"
        verbose_name_plural = "url hit logs"
        unique_together = ["path", "method"]
        ordering = ["-hit_count"]
        indexes = [
            models.Index(fields=["-hit_count"]),
            models.Index(fields=["path", "method"]),
        ]

    def __str__(self):
        return f"{self.method} {self.path} ({self.hit_count} hits)"

    def record_hit(self, response_time, is_error=False):
        self.hit_count += 1
        self.total_response_time += response_time
        self.avg_response_time = self.total_response_time / self.hit_count
        if self.min_response_time == 0 or response_time < self.min_response_time:
            self.min_response_time = response_time
        if response_time > self.max_response_time:
            self.max_response_time = response_time
        if is_error:
            self.error_count += 1
        self.last_accessed = timezone.now()
        self.save(update_fields=["hit_count", "total_response_time", "avg_response_time", "min_response_time", "max_response_time", "error_count", "last_accessed"])


class ActionLog(models.Model):
    class ActionType(models.TextChoices):
        CREATE = "create", "Create"
        UPDATE = "update", "Update"
        DELETE = "delete", "Delete"
        VIEW = "view", "View"
        LOGIN = "login", "Login"
        LOGOUT = "logout", "Logout"
        EXPORT = "export", "Export"
        IMPORT = "import", "Import"
        SHARE = "share", "Share"
        NOTIFICATION = "notification", "Notification"
        REMINDER = "reminder", "Reminder"

    timestamp = models.DateTimeField(default=timezone.now, db_index=True)
    action_type = models.CharField(max_length=30, choices=ActionType.choices, db_index=True)
    description = models.CharField(max_length=500)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="action_logs")
    household = models.ForeignKey("households.Household", on_delete=models.SET_NULL, null=True, blank=True, related_name="action_logs")
    resource_type = models.CharField(max_length=100, blank=True)
    resource_id = models.CharField(max_length=100, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        db_table = "action_logs"
        verbose_name = "action log"
        verbose_name_plural = "action logs"
        ordering = ["-timestamp"]
        indexes = [
            models.Index(fields=["-timestamp"]),
            models.Index(fields=["action_type", "-timestamp"]),
            models.Index(fields=["user", "-timestamp"]),
        ]

    def __str__(self):
        return f"{self.action_type}: {self.description}"


class DatabaseLog(models.Model):
    operation = models.CharField(max_length=10)
    table_name = models.CharField(max_length=100, db_index=True)
    record_count = models.IntegerField(default=0)
    execution_time = models.FloatField(default=0.0)
    timestamp = models.DateTimeField(default=timezone.now, db_index=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    success = models.BooleanField(default=True)
    error_message = models.TextField(blank=True)

    class Meta:
        db_table = "database_logs"
        verbose_name = "database log"
        verbose_name_plural = "database logs"
        ordering = ["-timestamp"]

    def __str__(self):
        return f"{self.operation} on {self.table_name} at {self.timestamp}"


class ActiveSession(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="active_sessions")
    session_key = models.CharField(max_length=40, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)
    last_activity = models.DateTimeField(default=timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "active_sessions"
        verbose_name = "active session"
        verbose_name_plural = "active sessions"
        ordering = ["-last_activity"]

    def __str__(self):
        return f"{self.user} - {self.ip_address} ({self.last_activity})"