from rest_framework import serializers
from .models import Account, BudgetCategory


class AccountSerializer(serializers.ModelSerializer):
    account_type = serializers.ChoiceField(choices=["checking", "savings", "credit_card", "cash", "investment", "loan", "mortgage", "other"])
    household_name = serializers.CharField(source="household.name", read_only=True)
    available_credit = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    utilization = serializers.FloatField(read_only=True)

    class Meta:
        model = Account
        fields = ["id", "household", "household_name", "name", "account_type", "balance", "credit_limit", "available_credit", "utilization", "color", "icon", "is_active", "is_system", "notes", "created_at", "updated_at"]
        read_only_fields = ["id", "is_system", "created_at", "updated_at"]


class AccountListSerializer(serializers.ModelSerializer):
    available_credit = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    utilization = serializers.FloatField(read_only=True)

    class Meta:
        model = Account
        fields = ["id", "household", "name", "account_type", "balance", "credit_limit", "available_credit", "utilization", "color", "icon", "is_active"]


class BudgetCategorySerializer(serializers.ModelSerializer):
    total_budget = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    current_spending = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    remaining_budget = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    percent_used = serializers.FloatField(read_only=True)
    household_name = serializers.CharField(source="household.name", read_only=True)
    subcategory_count = serializers.SerializerMethodField()

    class Meta:
        model = BudgetCategory
        fields = ["id", "household", "household_name", "name", "description", "color", "monthly_limit", "parent", "icon", "is_active", "is_system", "total_budget", "current_spending", "remaining_budget", "percent_used", "subcategory_count", "created_at", "updated_at"]
        read_only_fields = ["id", "is_system", "created_at", "updated_at"]

    def get_subcategory_count(self, obj):
        return obj.subcategories.filter(is_active=True).count()


class BudgetCategoryListSerializer(serializers.ModelSerializer):
    current_spending = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    remaining_budget = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    percent_used = serializers.FloatField(read_only=True)

    class Meta:
        model = BudgetCategory
        fields = ["id", "household", "name", "color", "monthly_limit", "parent", "is_active", "current_spending", "remaining_budget", "percent_used"]


class BudgetSummarySerializer(serializers.Serializer):
    household_id = serializers.IntegerField()
    month = serializers.CharField()
    year = serializers.IntegerField()
    total_budget = serializers.DecimalField(max_digits=12, decimal_places=2)
    total_spending = serializers.DecimalField(max_digits=12, decimal_places=2)
    remaining = serializers.DecimalField(max_digits=12, decimal_places=2)
    percent_used = serializers.FloatField()
    category_breakdown = BudgetCategoryListSerializer(many=True)
