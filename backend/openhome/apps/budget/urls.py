from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register("accounts", views.AccountViewSet, basename="budget-account")
router.register("categories", views.BudgetCategoryViewSet, basename="budget-category")

urlpatterns = [
    path("", include(router.urls)),
]