from decimal import Decimal
from django.db import models
from django.conf import settings
from itertools import groupby
from operator import attrgetter


class ReceiptComment(models.Model):
    receipt = models.ForeignKey("Receipt", on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="receipt_comments")
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "receipt_comments"
        verbose_name = "receipt comment"
        verbose_name_plural = "receipt comments"
        ordering = ["created_at"]

    def __str__(self):
        return f"Comment by {self.author} on {self.receipt}"


class Receipt(models.Model):
    household = models.ForeignKey("households.Household", on_delete=models.CASCADE, related_name="receipts")
    merchant = models.CharField(max_length=200)
    purchase_date = models.DateField()
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    tax_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    tip_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    notes = models.TextField(blank=True)
    paid_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="receipts")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="created_receipts", null=True)
    is_deleted = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "receipts"
        verbose_name = "receipt"
        verbose_name_plural = "receipts"
        ordering = ["-purchase_date", "-created_at"]

    def __str__(self):
        return f"{self.merchant} - {self.total_amount} ({self.purchase_date})"

    @property
    def line_items_total(self):
        return self.line_items.aggregate(total=models.Sum("total_price"))["total"] or Decimal("0.00")

    @property
    def balance(self):
        return self.total_amount - self.line_items_total

    @property
    def category_breakdown(self):
        items = self.line_items.filter(category__isnull=False).select_related("category")
        if not items:
            return []
        breakdown = []
        items_by_category = groupby(items, key=attrgetter("category_id"))
        for cat_id, cat_items in items_by_category:
            items_list = list(cat_items)
            category = items_list[0].category
            breakdown.append({
                "category_id": cat_id,
                "category_name": category.name if category else None,
                "category_color": category.color if category else None,
                "amount": sum(item.total_price for item in items_list),
                "items": items_list,
            })
        return breakdown

    @property
    def allocated_total(self):
        total = Decimal("0.00")
        for item in self.line_items.filter(category__isnull=False):
            total += item.total_price
        return total

    @property
    def allocation_balance(self):
        return self.total_amount - self.allocated_total


class ReceiptLineItem(models.Model):
    receipt = models.ForeignKey(Receipt, on_delete=models.CASCADE, related_name="line_items")
    category = models.ForeignKey("budget.BudgetCategory", on_delete=models.SET_NULL, null=True, blank=True, related_name="receipt_line_items")
    name = models.CharField(max_length=200)
    quantity = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("1.00"))
    unit_price = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    total_price = models.DecimalField(max_digits=12, decimal_places=2)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "receipt_line_items"
        verbose_name = "receipt line item"
        verbose_name_plural = "receipt line items"

    def save(self, *args, **kwargs):
        self.total_price = self.quantity * self.unit_price
        super().save(*args, **kwargs)


class ReceiptCategoryAllocation(models.Model):
    receipt = models.ForeignKey(Receipt, on_delete=models.CASCADE, related_name="allocations")
    category = models.ForeignKey("budget.BudgetCategory", on_delete=models.SET_NULL, null=True, related_name="allocations")
    line_items = models.ManyToManyField(ReceiptLineItem, blank=True, related_name="category_allocations")
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "receipt_category_allocations"
        verbose_name = "receipt category allocation"
        verbose_name_plural = "receipt category allocations"


class AllocationSummary(models.Model):
    receipt = models.OneToOneField(Receipt, on_delete=models.CASCADE, related_name="allocation_summary")
    unallocated_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "receipt_allocation_summary"
        verbose_name = "allocation summary"
        verbose_name_plural = "allocation summaries"


class ReceiptImage(models.Model):
    class StatusChoices(models.TextChoices):
        PENDING = "pending", "Pending"
        PROCESSING = "processing", "Processing"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"

    receipt = models.ForeignKey(Receipt, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="receipts/")
    status = models.CharField(max_length=20, choices=StatusChoices.choices, default=StatusChoices.PENDING)
    ocr_text = models.TextField(blank=True)
    ocr_confidence = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    error_message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "receipt_images"
        verbose_name = "receipt image"
        verbose_name_plural = "receipt images"

    def __str__(self):
        return f"Image for {self.receipt}"