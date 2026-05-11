from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters import rest_framework as filters
from django.utils import timezone
from datetime import date
from decimal import Decimal

from .models import Account, BudgetCategory
from .serializers import AccountSerializer, AccountListSerializer, BudgetCategorySerializer, BudgetCategoryListSerializer
from openhome.apps.core.permissions import IsHouseholdMember


class AccountFilter(filters.FilterSet):
    household = filters.NumberFilter()
    is_active = filters.BooleanFilter()
    account_type = filters.CharFilter()

    class Meta:
        model = Account
        fields = ["household", "is_active", "account_type"]


class AccountViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsHouseholdMember]
    filterset_class = AccountFilter
    search_fields = ["name", "notes"]
    ordering_fields = ["name", "balance", "created_at"]
    ordering = ["name"]

    def get_queryset(self):
        return Account.objects.filter(household__memberships__user=self.request.user).distinct()

    def get_serializer_class(self):
        if self.action == "list":
            return AccountListSerializer
        return AccountSerializer

    @action(detail=False, methods=["get"])
    def summary(self, request):
        household_id = request.query_params.get("household")
        if not household_id:
            return Response({"error": "household is required"}, status=400)

        from openhome.apps.households.models import Household
        household = Household.objects.filter(id=household_id, memberships__user=request.user).first()
        if not household:
            return Response({"error": "Household not found or access denied"}, status=403)

        accounts = Account.objects.filter(household=household, is_active=True)
        total_balance = Decimal("0.00")
        total_assets = Decimal("0.00")
        total_liabilities = Decimal("0.00")

        for acc in accounts:
            total_balance += acc.balance
            if acc.account_type == "credit_card" and acc.balance < 0:
                total_liabilities += abs(acc.balance)
            elif acc.account_type != "credit_card" and acc.balance >= 0:
                total_assets += acc.balance
            elif acc.account_type == "credit_card":
                total_assets += abs(acc.balance)

        return Response({
            "household_id": household_id,
            "total_balance": total_balance,
            "total_assets": total_assets,
            "total_liabilities": total_liabilities,
            "net_worth": total_assets - total_liabilities,
            "account_count": accounts.count(),
        })


class BudgetCategoryFilter(filters.FilterSet):
    household = filters.NumberFilter()
    is_active = filters.BooleanFilter()
    parent = filters.CharFilter(method="filter_parent_null")

    class Meta:
        model = BudgetCategory
        fields = ["household", "is_active", "parent"]

    def filter_parent_null(self, queryset, name, value):
        return queryset.filter(parent__isnull=True)


class BudgetCategoryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsHouseholdMember]
    filterset_class = BudgetCategoryFilter
    search_fields = ["name", "description"]
    ordering_fields = ["name", "monthly_limit", "created_at"]
    ordering = ["name"]

    def get_queryset(self):
        return BudgetCategory.objects.filter(household__memberships__user=self.request.user).distinct()

    def get_serializer_class(self):
        if self.action == "list":
            return BudgetCategoryListSerializer
        return BudgetCategorySerializer

    @action(detail=False, methods=["get"])
    def summary(self, request):
        household_id = request.query_params.get("household")
        year = int(request.query_params.get("year", date.today().year))
        month = int(request.query_params.get("month", date.today().month))

        if not household_id:
            return Response({"error": "household is required"}, status=400)

        from openhome.apps.households.models import Household
        household = Household.objects.filter(id=household_id, memberships__user=request.user).first()
        if not household:
            return Response({"error": "Household not found or access denied"}, status=403)

        categories = BudgetCategory.objects.filter(household=household, is_active=True, parent__isnull=True)
        start_date = date(year, month, 1)
        if month == 12:
            end_date = date(year + 1, 1, 1) - timezone.timedelta(days=1)
        else:
            end_date = date(year, month + 1, 1) - timezone.timedelta(days=1)

        total_budget = Decimal("0.00")
        total_spending = Decimal("0.00")
        category_data = []

        for cat in categories:
            total_budget += cat.monthly_limit
            spending = Decimal("0.00")
            for alloc in cat.allocations.filter(receipt__purchase_date__gte=start_date, receipt__purchase_date__lte=end_date, receipt__is_deleted=False).all():
                spending += alloc.amount

            for subcat in cat.subcategories.filter(is_active=True):
                total_budget += subcat.monthly_limit
                for alloc in subcat.allocations.filter(receipt__purchase_date__gte=start_date, receipt__purchase_date__lte=end_date, receipt__is_deleted=False).all():
                    spending += alloc.amount

            total_spending += spending
            category_data.append(
                {
                    "id": cat.id,
                    "household": cat.household_id,
                    "name": cat.name,
                    "color": cat.color,
                    "monthly_limit": cat.monthly_limit,
                    "parent": cat.parent_id,
                    "is_active": cat.is_active,
                    "current_spending": spending,
                    "remaining_budget": cat.monthly_limit - spending,
                    "percent_used": float((spending / cat.monthly_limit) * 100) if cat.monthly_limit > 0 else 0,
                }
            )

        remaining = total_budget - total_spending
        percent_used = float((total_spending / total_budget) * 100) if total_budget > 0 else 0

        return Response(
            {
                "household_id": household_id,
                "month": str(month).zfill(2),
                "year": year,
                "total_budget": total_budget,
                "total_spending": total_spending,
                "remaining": remaining,
                "percent_used": percent_used,
                "category_breakdown": category_data,
            }
        )