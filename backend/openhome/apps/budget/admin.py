from django.contrib import admin
from .models import BudgetCategory


@admin.register(BudgetCategory)
class BudgetCategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "household", "monthly_limit", "parent", "is_active", "is_system"]
    list_filter = ["is_active", "household"]
    search_fields = ["name", "description"]