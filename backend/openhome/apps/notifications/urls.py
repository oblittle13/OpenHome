from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register("notifications", views.NotificationViewSet, basename="notification")
router.register("reminders", views.ReminderViewSet, basename="reminder")

urlpatterns = [
    path("", include(router.urls)),
]