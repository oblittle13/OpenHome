from django.urls import path
from . import views

urlpatterns = [
    path("login/", views.DashboardLoginView.as_view(), name="login"),
    path("logout/", views.DashboardLogoutView.as_view(), name="logout"),
    path("", views.ErrorDashboardView.as_view(), name="dashboard"),
    path("errors/<int:error_id>/", views.get_error_detail, name="error-detail"),
    path("errors/<int:error_id>/resolve/", views.mark_error_resolved, name="resolve-error"),
    path("api/dashboard-users/", views.DashboardUserViewSet.as_view({"get": "list", "post": "create"}), name="dashboard-users-list"),
    path("api/dashboard-users/<int:pk>/", views.DashboardUserViewSet.as_view({"get": "retrieve", "patch": "partial_update", "delete": "destroy"}), name="dashboard-users-detail"),
]