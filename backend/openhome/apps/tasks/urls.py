from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register("tasks", views.TaskViewSet, basename="task")
router.register("recurring-rules", views.RecurringRuleViewSet, basename="recurring-rule")

urlpatterns = [
    path("", include(router.urls)),
]