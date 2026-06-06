import os
import tempfile

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from django_filters import rest_framework as filters
from django.db.models import Sum, Q
from django.utils import timezone

from .models import Receipt, ReceiptLineItem, ReceiptComment, ReceiptImage
from .serializers import (
    ReceiptSerializer, ReceiptCreateSerializer, ReceiptListSerializer,
    ReceiptLineItemSerializer, ReceiptCommentSerializer, ReceiptCommentCreateSerializer,
    ReceiptImageSerializer, BatchCategoryAssignSerializer
)
from openhome.apps.core.permissions import IsHouseholdMember
from .services import OCRService


class ReceiptFilter(filters.FilterSet):
    household = filters.NumberFilter()
    paid_by = filters.NumberFilter()
    date_from = filters.DateFilter(field_name="purchase_date", lookup_expr="gte")
    date_to = filters.DateFilter(field_name="purchase_date", lookup_expr="lte")
    has_unallocated = filters.BooleanFilter(method="filter_has_unallocated")
    search = filters.CharFilter(method="filter_search")

    class Meta:
        model = Receipt
        fields = ["household", "paid_by", "date_from", "date_to", "has_unallocated"]

    def filter_search(self, queryset, name, value):
        return queryset.filter(Q(merchant__icontains=value) | Q(notes__icontains=value))

    def filter_has_unallocated(self, queryset, name, value):
        if value:
            return queryset.exclude(line_items__category__isnull=False).distinct()
        return queryset


class ReceiptViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsHouseholdMember]
    filterset_class = ReceiptFilter
    search_fields = ["merchant", "notes"]
    ordering_fields = ["purchase_date", "total_amount", "created_at"]
    ordering = ["-purchase_date", "-created_at"]

    def get_queryset(self):
        return Receipt.objects.filter(household__memberships__user=self.request.user, is_deleted=False).distinct()

    def get_serializer_class(self):
        if self.action in ["create", "update", "partial_update"]:
            return ReceiptCreateSerializer
        if self.action == "list":
            return ReceiptListSerializer
        return ReceiptSerializer

    def perform_create(self, serializer):
        receipt = serializer.save(paid_by=self.request.user)
        self._notify_unallocated(receipt)

    def perform_update(self, serializer):
        receipt = serializer.save()
        self._notify_unallocated(receipt)

    def _notify_unallocated(self, receipt):
        from openhome.apps.notifications.models import Notification

        if receipt.allocation_balance > 0:
            for member in receipt.household.members.all():
                if member.user != self.request.user:
                    Notification.objects.create(
                        household=receipt.household,
                        recipient=member.user,
                        sender=self.request.user,
                        notification_type=Notification.TypeChoices.RECEIPT_UNALLOCATED,
                        title=f"Unallocated items on {receipt.merchant}",
                        message=f"This receipt has {receipt.line_items.filter(category__isnull=True).count()} unallocated item(s) worth {receipt.allocation_balance}.",
                        link=f"/receipts/{receipt.id}",
                        related_receipt=receipt,
                        metadata={"balance": str(receipt.allocation_balance)},
                    )

    def perform_destroy(self, instance):
        instance.is_deleted = True
        instance.save()

    @action(detail=False, methods=["get"])
    def recent(self, request):
        receipts = self.get_queryset()[:10]
        return Response(ReceiptListSerializer(receipts, many=True).data)

    @action(detail=False, methods=["get"])
    def unallocated(self, request):
        household_id = request.query_params.get("household")
        if not household_id:
            return Response({"error": "household required"}, status=400)

        receipts = self.get_queryset().filter(household_id=household_id, line_items__category__isnull=True).distinct()
        return Response(ReceiptListSerializer(receipts, many=True).data)

    @action(detail=False, methods=["get"])
    def totals(self, request):
        household_id = request.query_params.get("household")
        if not household_id:
            return Response({"error": "household required"}, status=400)

        from datetime import date

        today = date.today()
        month_start = today.replace(day=1)

        monthly = Receipt.objects.filter(household_id=household_id, purchase_date__gte=month_start, is_deleted=False).aggregate(total=Sum("total_amount"))["total"] or 0
        annual = Receipt.objects.filter(household_id=household_id, purchase_date__year=today.year, is_deleted=False).aggregate(total=Sum("total_amount"))["total"] or 0
        total = Receipt.objects.filter(household_id=household_id, is_deleted=False).aggregate(total=Sum("total_amount"))["total"] or 0
        unallocated_count = Receipt.objects.filter(household_id=household_id, is_deleted=False).exclude(line_items__category__isnull=False).distinct().count()

        return Response({
            "monthly": monthly, "annual": annual, "total": total,
            "count": self.get_queryset().filter(household_id=household_id).count(),
            "unallocated_count": unallocated_count,
        })


class ReceiptLineItemViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsHouseholdMember]
    serializer_class = ReceiptLineItemSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        return ReceiptLineItem.objects.filter(
            receipt__household__memberships__user=self.request.user,
            receipt__is_deleted=False
        ).select_related("category", "receipt")

    @action(detail=False, methods=["post"])
    def batch_assign_category(self, request):
        serializer = BatchCategoryAssignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        line_item_ids = serializer.validated_data["line_item_ids"]
        category_id = serializer.validated_data["category_id"]

        line_items = self.get_queryset().filter(id__in=line_item_ids)
        updated_count = line_items.update(category_id=category_id)

        return Response({
            "updated": updated_count,
            "category_id": category_id,
            "message": f"Updated {updated_count} line item(s)",
        })

    @action(detail=False, methods=["post"])
    def batch_update(self, request):
        ids = request.data.get("ids", [])
        updates = request.data.get("updates", {})

        if not ids:
            return Response({"error": "ids required"}, status=400)

        line_items = self.get_queryset().filter(id__in=ids)
        for item in line_items:
            for field, value in updates.items():
                if field in ["name", "quantity", "unit_price", "notes"]:
                    setattr(item, field, value)
            item.save()

        return Response({"updated": line_items.count()})


class ReceiptCommentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsHouseholdMember]
    serializer_class = ReceiptCommentSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        return ReceiptComment.objects.filter(
            receipt__household__memberships__user=self.request.user,
            receipt__is_deleted=False
        ).select_related("author", "receipt")

    def get_serializer_class(self):
        if self.action == "create":
            return ReceiptCommentCreateSerializer
        return ReceiptCommentSerializer

    def perform_create(self, serializer):
        comment = serializer.save()
        self._notify_comment(comment)

    def _notify_comment(self, comment):
        from openhome.apps.notifications.models import Notification

        for member in comment.receipt.household.members.all():
            if member.user != comment.author:
                Notification.objects.create(
                    household=comment.receipt.household,
                    recipient=member.user,
                    sender=comment.author,
                    notification_type=Notification.TypeChoices.RECEIPT_COMMENT,
                    title=f"New comment on {comment.receipt.merchant}",
                    message=f"{comment.author.full_name}: {comment.content[:100]}",
                    link=f"/receipts/{comment.receipt.id}",
                    related_receipt=comment.receipt,
                    metadata={"comment_id": comment.id},
                )


class ReceiptImageUploadView(viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated, IsHouseholdMember]
    serializer_class = ReceiptImageSerializer
    parser_classes = [MultiPartParser, FormParser]

    @action(detail=False, methods=["post"], permission_classes=[IsAuthenticated])
    def scan(self, request):
        """OCR scan an image and return parsed receipt data without any DB writes."""
        image_file = request.FILES.get("image")
        if not image_file:
            return Response({"error": "No image file provided"}, status=400)

        suffix = os.path.splitext(image_file.name)[1] or ".jpg"
        tmp_path = None
        try:
            with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
                for chunk in image_file.chunks():
                    tmp.write(chunk)
                tmp_path = tmp.name

            ocr_result = OCRService.extract_text_from_image(tmp_path)
            text = ocr_result.get("text", "")
            line_items = OCRService.parse_line_items(text)
            total = OCRService.extract_total(text)
            tax = OCRService.extract_tax(text)

            return Response({
                "text": text,
                "confidence": float(ocr_result.get("confidence") or 0),
                "merchant": OCRService.extract_merchant(text),
                "total": str(total) if total else None,
                "tax": str(tax) if tax else None,
                "line_items": [
                    {
                        "name": item["name"],
                        "quantity": str(item["quantity"]),
                        "unit_price": str(item["unit_price"]),
                    }
                    for item in line_items
                ],
            })
        except Exception as e:
            return Response({
                "text": "",
                "confidence": 0,
                "merchant": "",
                "total": None,
                "tax": None,
                "line_items": [],
                "error": str(e),
            })
        finally:
            if tmp_path:
                try:
                    os.unlink(tmp_path)
                except Exception:
                    pass

    @action(detail=False, methods=["post"])
    def upload(self, request):
        receipt_id = request.data.get("receipt")
        if not receipt_id:
            return Response({"error": "receipt ID required"}, status=400)

        try:
            receipt = Receipt.objects.get(id=receipt_id, is_deleted=False)
        except Receipt.DoesNotExist:
            return Response({"error": "Receipt not found"}, status=404)

        if not receipt.household.members.filter(user=request.user).exists():
            return Response({"error": "Not a member of this household"}, status=403)

        image_file = request.FILES.get("image")
        if not image_file:
            return Response({"error": "No image file provided"}, status=400)

        receipt_image = ReceiptImage.objects.create(
            receipt=receipt,
            image=image_file,
            status=ReceiptImage.StatusChoices.PROCESSING,
        )

        try:
            ocr_result = OCRService.extract_text_from_image(receipt_image.image.path)
            text = ocr_result.get("text", "")

            receipt_image.ocr_text = text
            receipt_image.ocr_confidence = ocr_result.get("confidence") or 0
            receipt_image.status = ReceiptImage.StatusChoices.COMPLETED
            receipt_image.processed_at = timezone.now()
            receipt_image.save()

            if text:
                line_items = OCRService.parse_line_items(text)
                if line_items:
                    ReceiptLineItem.objects.filter(receipt=receipt).delete()
                    for item_data in line_items:
                        ReceiptLineItem.objects.create(receipt=receipt, **item_data)

        except Exception as e:
            receipt_image.status = ReceiptImage.StatusChoices.FAILED
            receipt_image.error_message = str(e)
            receipt_image.save()

        return Response(ReceiptImageSerializer(receipt_image).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["post"])
    def process(self, request):
        return Response({"status": "Upload now processes synchronously. Use /upload/ endpoint."})
