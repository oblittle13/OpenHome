from decimal import Decimal
from django.db import models


class Account(models.Model):
    ACCOUNT_TYPES = [
        ("checking", "Checking"),
        ("savings", "Savings"),
        ("credit_card", "Credit Card"),
        ("cash", "Cash"),
        ("investment", "Investment"),
        ("other", "Other"),
    ]

    household = models.ForeignKey("households.Household", on_delete=models.CASCADE, related_name="accounts")
    name = models.CharField(max_length=100)
    account_type = models.CharField(max_length=20, choices=ACCOUNT_TYPES, default="checking")
    balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    credit_limit = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    color = models.CharField(max_length=7, default="#6366F1")
    icon = models.CharField(max_length=50, blank=True)
    is_active = models.BooleanField(default=True)
    is_system = models.BooleanField(default=False)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "budget_accounts"
        verbose_name = "account"
        verbose_name_plural = "accounts"
        ordering = ["name"]

    def __str__(self):
        return f"{self.household.name} - {self.name}"

    @property
    def available_credit(self):
        if self.account_type == "credit_card" and self.credit_limit:
            return self.credit_limit - abs(self.balance)
        return None

    @property
    def utilization(self):
        if self.account_type == "credit_card" and self.credit_limit and self.credit_limit > 0:
            return min(100, float(abs(self.balance) / self.credit_limit) * 100)
        return None


class BudgetCategory(models.Model):
    household = models.ForeignKey("households.Household", on_delete=models.CASCADE, related_name="budget_categories")
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    color = models.CharField(max_length=7, default="#6366F1")
    monthly_limit = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    parent = models.ForeignKey("self", on_delete=models.SET_NULL, null=True, blank=True, related_name="subcategories")
    icon = models.CharField(max_length=50, blank=True)
    is_active = models.BooleanField(default=True)
    is_system = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "budget_categories"
        verbose_name = "budget category"
        verbose_name_plural = "budget categories"
        ordering = ["name"]

    def __str__(self):
        return f"{self.household.name} - {self.name}"

    @property
    def total_budget(self):
        subs = self.subcategories.filter(is_active=True)
        total = self.monthly_limit
        for sub in subs:
            total += sub.monthly_limit
        return total

    @property
    def current_spending(self):
        from datetime import date
        start = date.today().replace(day=1)
        total = Decimal("0.00")
        for alloc in self.allocations.filter(receipt__is_deleted=False).all():
            if alloc.receipt and alloc.receipt.purchase_date >= start:
                total += alloc.amount
        return total

    @property
    def remaining_budget(self):
        return self.monthly_limit - self.current_spending

    @property
    def percent_used(self):
        if self.monthly_limit > 0:
            return min(100, float(self.current_spending / self.monthly_limit) * 100)
        return 0