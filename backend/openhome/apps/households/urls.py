from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register("", views.HouseholdViewSet, basename="household")
router.register("invites", views.InviteViewSet, basename="invite")

urlpatterns = [
    path("", include(router.urls)),
]