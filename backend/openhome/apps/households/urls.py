from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register("", views.HouseholdViewSet, basename="household")
router.register("invites", views.InviteViewSet, basename="invite")

urlpatterns = [
    path("invites/<str:token>/accept/", views.InviteAcceptView.as_view(), name="invite-token-accept"),
    path("invites/<str:token>/decline/", views.InviteDeclineView.as_view(), name="invite-token-decline"),
    path("", include(router.urls)),
]
