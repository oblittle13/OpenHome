from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register("", views.ReceiptViewSet, basename="receipt")
router.register("line-items", views.ReceiptLineItemViewSet, basename="receipt-line-item")
router.register("comments", views.ReceiptCommentViewSet, basename="receipt-comment")
router.register("images", views.ReceiptImageUploadView, basename="receipt-image")

urlpatterns = [
    path("", include(router.urls)),
]