from django.contrib import admin
from .models import Receipt, ReceiptLineItem, ReceiptCategoryAllocation


class ReceiptLineItemInline(admin.TabularInline):
    model = ReceiptLineItem
    extra = 1


class ReceiptCategoryAllocationInline(admin.TabularInline):
    model = ReceiptCategoryAllocation
    extra = 1


@admin.register(Receipt)
class ReceiptAdmin(admin.ModelAdmin):
    list_display = ["merchant", "household", "purchase_date", "total_amount", "paid_by", "is_deleted"]
    list_filter = ["is_deleted", "household", "purchase_date"]
    search_fields = ["merchant", "notes"]
    inlines = [ReceiptLineItemInline, ReceiptCategoryAllocationInline]


@admin.register(ReceiptLineItem)
class ReceiptLineItemAdmin(admin.ModelAdmin):
    list_display = ["name", "receipt", "quantity", "unit_price", "total_price"]
    search_fields = ["name"]


@admin.register(ReceiptCategoryAllocation)
class ReceiptCategoryAllocationAdmin(admin.ModelAdmin):
    list_display = ["receipt", "category", "amount", "created_at"]
    list_filter = ["category"]