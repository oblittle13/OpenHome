import pytest
from rest_framework import status
from decimal import Decimal
from openhome.apps.households.models import Household, HouseholdMembership
from openhome.apps.budget.models import Account, BudgetCategory


@pytest.fixture
def budget_household(db, authenticated_user):
    household = Household.objects.create(name="Budget Home", created_by=authenticated_user)
    HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
    return household


@pytest.mark.django_db
class TestBudgetAPI:
    def test_create_category(self, api_client_auth, budget_household):
        data = {"household": budget_household.id, "name": "Food & Dining", "monthly_limit": "500.00", "color": "#22C55E", "description": "Restaurant and food expenses"}
        response = api_client_auth.post("/api/budget/categories/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["name"] == "Food & Dining"
        assert response.data["monthly_limit"] == "500.00"

    def test_list_categories(self, api_client_auth, budget_household):
        BudgetCategory.objects.create(household=budget_household, name="Transport", monthly_limit=Decimal("200.00"), color="#3B82F6")
        BudgetCategory.objects.create(household=budget_household, name="Entertainment", monthly_limit=Decimal("100.00"), color="#EC4899")
        response = api_client_auth.get("/api/budget/categories/")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 2

    def test_update_category(self, api_client_auth, budget_household):
        cat = BudgetCategory.objects.create(household=budget_household, name="Old Name", monthly_limit=Decimal("100.00"), color="#000000")
        data = {"name": "New Name", "monthly_limit": "200.00"}
        response = api_client_auth.patch(f"/api/budget/categories/{cat.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        cat.refresh_from_db()
        assert cat.name == "New Name"
        assert cat.monthly_limit == Decimal("200.00")

    def test_delete_category(self, api_client_auth, budget_household):
        cat = BudgetCategory.objects.create(household=budget_household, name="To Delete", monthly_limit=Decimal("50.00"), color="#FF0000")
        response = api_client_auth.delete(f"/api/budget/categories/{cat.id}/")
        assert response.status_code == status.HTTP_204_NO_CONTENT

    def test_subcategory(self, api_client_auth, budget_household):
        parent = BudgetCategory.objects.create(household=budget_household, name="Parent Category", monthly_limit=Decimal("1000.00"), color="#6366F1")
        data = {"household": budget_household.id, "name": "Sub Category", "monthly_limit": "200.00", "color": "#10B981", "parent": parent.id}
        response = api_client_auth.post("/api/budget/categories/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["parent"] == parent.id

    def test_budget_summary(self, api_client_auth, budget_household):
        cat = BudgetCategory.objects.create(household=budget_household, name="Summary Category", monthly_limit=Decimal("500.00"), color="#F59E0B")
        response = api_client_auth.get(f"/api/budget/categories/summary/?household={budget_household.id}")
        assert response.status_code == status.HTTP_200_OK
        assert "total_budget" in response.data
        assert "total_spending" in response.data
        assert "category_breakdown" in response.data

    def test_inactive_category_excluded(self, api_client_auth, budget_household):
        BudgetCategory.objects.create(household=budget_household, name="Inactive", monthly_limit=Decimal("100.00"), is_active=False, color="#999999")
        response = api_client_auth.get(f"/api/budget/categories/summary/?household={budget_household.id}")
        assert response.status_code == status.HTTP_200_OK
        for cat in response.data["category_breakdown"]:
            assert cat["name"] != "Inactive"

    def test_category_search(self, api_client_auth, budget_household):
        BudgetCategory.objects.create(household=budget_household, name="Unique Search Term ABC", monthly_limit=Decimal("50.00"), color="#333333")
        response = api_client_auth.get("/api/budget/categories/?search=ABC")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 1

    def test_category_with_zero_limit(self, api_client_auth, budget_household):
        data = {"household": budget_household.id, "name": "Zero Limit Category", "monthly_limit": "0.00", "color": "#000000"}
        response = api_client_auth.post("/api/budget/categories/", data)
        assert response.status_code in [status.HTTP_201_CREATED, status.HTTP_400_BAD_REQUEST]

    def test_category_with_high_limit(self, api_client_auth, budget_household):
        data = {"household": budget_household.id, "name": "High Limit Category", "monthly_limit": "1000000.00", "color": "#FF0000"}
        response = api_client_auth.post("/api/budget/categories/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_update_category_color(self, api_client_auth, budget_household):
        cat = BudgetCategory.objects.create(household=budget_household, name="Color Update Category", monthly_limit=Decimal("100.00"), color="#000000")
        data = {"color": "#00FF00"}
        response = api_client_auth.patch(f"/api/budget/categories/{cat.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        cat.refresh_from_db()
        assert cat.color == "#00FF00"

    def test_update_category_description(self, api_client_auth, budget_household):
        cat = BudgetCategory.objects.create(household=budget_household, name="Description Update Category", monthly_limit=Decimal("100.00"), color="#000000")
        data = {"description": "Updated description"}
        response = api_client_auth.patch(f"/api/budget/categories/{cat.id}/", data)
        assert response.status_code == status.HTTP_200_OK

    def test_get_nonexistent_category(self, api_client_auth):
        response = api_client_auth.get("/api/budget/categories/99999/")
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_update_nonexistent_category(self, api_client_auth):
        data = {"name": "Updated Name"}
        response = api_client_auth.patch("/api/budget/categories/99999/", data)
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_delete_nonexistent_category(self, api_client_auth):
        response = api_client_auth.delete("/api/budget/categories/99999/")
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_filter_active_categories(self, api_client_auth, budget_household):
        BudgetCategory.objects.create(household=budget_household, name="Active Category", monthly_limit=Decimal("100.00"), is_active=True, color="#00FF00")
        BudgetCategory.objects.create(household=budget_household, name="Inactive Category", monthly_limit=Decimal("100.00"), is_active=False, color="#FF0000")
        response = api_client_auth.get("/api/budget/categories/?is_active=true")
        assert response.status_code == status.HTTP_200_OK

    def test_filter_categories_by_household(self, api_client_auth, budget_household):
        response = api_client_auth.get(f"/api/budget/categories/?household={budget_household.id}")
        assert response.status_code == status.HTTP_200_OK

    def test_pagination_of_categories(self, api_client_auth, budget_household):
        for i in range(25):
            BudgetCategory.objects.create(household=budget_household, name=f"Category {i}", monthly_limit=Decimal("100.00"), color="#000000")
        response = api_client_auth.get("/api/budget/categories/")
        assert response.status_code == status.HTTP_200_OK
        assert "results" in response.data

    def test_budget_summary_with_multiple_categories(self, api_client_auth, budget_household):
        BudgetCategory.objects.create(household=budget_household, name="Category 1", monthly_limit=Decimal("500.00"), color="#FF0000")
        BudgetCategory.objects.create(household=budget_household, name="Category 2", monthly_limit=Decimal("300.00"), color="#00FF00")
        BudgetCategory.objects.create(household=budget_household, name="Category 3", monthly_limit=Decimal("200.00"), color="#0000FF")
        response = api_client_auth.get(f"/api/budget/categories/summary/?household={budget_household.id}")
        assert response.status_code == status.HTTP_200_OK
        assert Decimal(response.data["total_budget"]) == Decimal("1000.00")

    def test_budget_summary_with_year_month_params(self, api_client_auth, budget_household):
        BudgetCategory.objects.create(household=budget_household, name="Dated Category", monthly_limit=Decimal("500.00"), color="#FF0000")
        response = api_client_auth.get(f"/api/budget/categories/summary/?household={budget_household.id}&year=2024&month=6")
        assert response.status_code == status.HTTP_200_OK

    def test_category_str_representation(self, budget_household):
        cat = BudgetCategory.objects.create(household=budget_household, name="String Test Category", monthly_limit=Decimal("100.00"), color="#000000")
        assert "String Test Category" in str(cat)

    def test_category_ordering_by_name(self, api_client_auth, budget_household):
        BudgetCategory.objects.create(household=budget_household, name="Zebra Category", monthly_limit=Decimal("100.00"), color="#000000")
        BudgetCategory.objects.create(household=budget_household, name="Apple Category", monthly_limit=Decimal("100.00"), color="#000000")
        response = api_client_auth.get("/api/budget/categories/?ordering=name")
        assert response.status_code == status.HTTP_200_OK

    def test_category_ordering_by_monthly_limit(self, api_client_auth, budget_household):
        response = api_client_auth.get("/api/budget/categories/?ordering=monthly_limit")
        assert response.status_code == status.HTTP_200_OK

    def test_create_category_without_description(self, api_client_auth, budget_household):
        data = {"household": budget_household.id, "name": "No Description Category", "monthly_limit": "100.00", "color": "#000000"}
        response = api_client_auth.post("/api/budget/categories/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_update_category_to_inactive(self, api_client_auth, budget_household):
        cat = BudgetCategory.objects.create(household=budget_household, name="Toggle Category", monthly_limit=Decimal("100.00"), is_active=True, color="#000000")
        data = {"is_active": False}
        response = api_client_auth.patch(f"/api/budget/categories/{cat.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        cat.refresh_from_db()
        assert cat.is_active is False


@pytest.mark.django_db
class TestAccountAPI:
    def test_create_account(self, api_client_auth, budget_household):
        data = {"household": budget_household.id, "name": "Main Checking", "account_type": "checking", "balance": "2500.00", "color": "#22C55E"}
        response = api_client_auth.post("/api/budget/accounts/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["name"] == "Main Checking"
        assert response.data["account_type"] == "checking"
        assert response.data["balance"] == "2500.00"

    def test_list_accounts(self, api_client_auth, budget_household):
        Account.objects.create(household=budget_household, name="Savings Account", account_type="savings", balance=Decimal("5000.00"), color="#3B82F6")
        Account.objects.create(household=budget_household, name="Credit Card", account_type="credit_card", balance=Decimal("-500.00"), credit_limit=Decimal("2000.00"), color="#EC4899")
        response = api_client_auth.get("/api/budget/accounts/")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 2

    def test_update_account(self, api_client_auth, budget_household):
        acc = Account.objects.create(household=budget_household, name="Old Account", account_type="checking", balance=Decimal("100.00"), color="#000000")
        data = {"name": "New Account", "balance": "500.00", "account_type": "savings"}
        response = api_client_auth.patch(f"/api/budget/accounts/{acc.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        acc.refresh_from_db()
        assert acc.name == "New Account"
        assert acc.balance == Decimal("500.00")
        assert acc.account_type == "savings"

    def test_delete_account(self, api_client_auth, budget_household):
        acc = Account.objects.create(household=budget_household, name="To Delete", account_type="cash", balance=Decimal("50.00"), color="#FF0000")
        response = api_client_auth.delete(f"/api/budget/accounts/{acc.id}/")
        assert response.status_code == status.HTTP_204_NO_CONTENT

    def test_account_summary(self, api_client_auth, budget_household):
        Account.objects.create(household=budget_household, name="Checking", account_type="checking", balance=Decimal("1000.00"), color="#22C55E")
        Account.objects.create(household=budget_household, name="Credit Card", account_type="credit_card", balance=Decimal("-300.00"), credit_limit=Decimal("2000.00"), color="#EC4899")
        response = api_client_auth.get(f"/api/budget/accounts/summary/?household={budget_household.id}")
        assert response.status_code == status.HTTP_200_OK
        assert "total_balance" in response.data
        assert "total_assets" in response.data
        assert "total_liabilities" in response.data
        assert "net_worth" in response.data
        assert response.data["account_count"] == 2

    def test_account_type_filter(self, api_client_auth, budget_household):
        Account.objects.create(household=budget_household, name="Checking", account_type="checking", balance=Decimal("1000.00"), color="#22C55E")
        Account.objects.create(household=budget_household, name="Savings", account_type="savings", balance=Decimal("2000.00"), color="#3B82F6")
        Account.objects.create(household=budget_household, name="Credit Card", account_type="credit_card", balance=Decimal("-200.00"), color="#EC4899")
        response = api_client_auth.get("/api/budget/accounts/?account_type=checking")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 1
        for acc in response.data["results"]:
            assert acc["account_type"] == "checking"

    def test_credit_card_utilization(self, api_client_auth, budget_household):
        acc = Account.objects.create(household=budget_household, name="Credit Card", account_type="credit_card", balance=Decimal("-800.00"), credit_limit=Decimal("2000.00"), color="#EC4899")
        response = api_client_auth.get(f"/api/budget/accounts/{acc.id}/")
        assert response.status_code == status.HTTP_200_OK
        assert response.data["utilization"] is not None
        assert response.data["utilization"] == 40.0
        assert response.data["available_credit"] == "1200.00"

    def test_create_savings_account(self, api_client_auth, budget_household):
        data = {"household": budget_household.id, "name": "Savings Account", "account_type": "savings", "balance": "5000.00", "color": "#00FF00"}
        response = api_client_auth.post("/api/budget/accounts/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_create_cash_account(self, api_client_auth, budget_household):
        data = {"household": budget_household.id, "name": "Cash Account", "account_type": "cash", "balance": "500.00", "color": "#FFFF00"}
        response = api_client_auth.post("/api/budget/accounts/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_create_investment_account(self, api_client_auth, budget_household):
        data = {"household": budget_household.id, "name": "Investment Account", "account_type": "investment", "balance": "10000.00", "color": "#0000FF"}
        response = api_client_auth.post("/api/budget/accounts/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_create_credit_card_with_limit(self, api_client_auth, budget_household):
        data = {"household": budget_household.id, "name": "Visa Card", "account_type": "credit_card", "balance": "-200.00", "credit_limit": "5000.00", "color": "#FF0000"}
        response = api_client_auth.post("/api/budget/accounts/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_account_with_negative_balance(self, api_client_auth, budget_household):
        data = {"household": budget_household.id, "name": "Overdraft Account", "account_type": "checking", "balance": "-100.00", "color": "#FF0000"}
        response = api_client_auth.post("/api/budget/accounts/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_account_with_zero_balance(self, api_client_auth, budget_household):
        data = {"household": budget_household.id, "name": "Empty Account", "account_type": "checking", "balance": "0.00", "color": "#000000"}
        response = api_client_auth.post("/api/budget/accounts/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_update_account_balance(self, api_client_auth, budget_household):
        acc = Account.objects.create(household=budget_household, name="Balance Update Account", account_type="checking", balance=Decimal("100.00"), color="#000000")
        data = {"balance": "500.00"}
        response = api_client_auth.patch(f"/api/budget/accounts/{acc.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        acc.refresh_from_db()
        assert acc.balance == Decimal("500.00")

    def test_update_account_notes(self, api_client_auth, budget_household):
        acc = Account.objects.create(household=budget_household, name="Notes Update Account", account_type="checking", balance=Decimal("100.00"), color="#000000")
        data = {"notes": "Updated notes"}
        response = api_client_auth.patch(f"/api/budget/accounts/{acc.id}/", data)
        assert response.status_code == status.HTTP_200_OK

    def test_get_nonexistent_account(self, api_client_auth):
        response = api_client_auth.get("/api/budget/accounts/99999/")
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_update_nonexistent_account(self, api_client_auth):
        data = {"name": "Updated Name"}
        response = api_client_auth.patch("/api/budget/accounts/99999/", data)
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_delete_nonexistent_account(self, api_client_auth):
        response = api_client_auth.delete("/api/budget/accounts/99999/")
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_account_summary_calculation(self, api_client_auth, budget_household):
        Account.objects.create(household=budget_household, name="Assets", account_type="checking", balance=Decimal("1000.00"), color="#00FF00")
        Account.objects.create(household=budget_household, name="Liabilities", account_type="credit_card", balance=Decimal("-500.00"), credit_limit=Decimal("1000.00"), color="#FF0000")
        response = api_client_auth.get(f"/api/budget/accounts/summary/?household={budget_household.id}")
        assert response.status_code == status.HTTP_200_OK
        assert Decimal(response.data["net_worth"]) == Decimal("500.00")

    def test_filter_accounts_by_household(self, api_client_auth, budget_household):
        response = api_client_auth.get(f"/api/budget/accounts/?household={budget_household.id}")
        assert response.status_code == status.HTTP_200_OK

    def test_filter_active_accounts(self, api_client_auth, budget_household):
        Account.objects.create(household=budget_household, name="Active Account", account_type="checking", balance=Decimal("100.00"), is_active=True, color="#00FF00")
        Account.objects.create(household=budget_household, name="Inactive Account", account_type="checking", balance=Decimal("100.00"), is_active=False, color="#FF0000")
        response = api_client_auth.get("/api/budget/accounts/?is_active=true")
        assert response.status_code == status.HTTP_200_OK

    def test_account_str_representation(self, budget_household):
        acc = Account.objects.create(household=budget_household, name="String Test Account", account_type="checking", balance=Decimal("100.00"), color="#000000")
        assert "String Test Account" in str(acc)

    def test_pagination_of_accounts(self, api_client_auth, budget_household):
        for i in range(25):
            Account.objects.create(household=budget_household, name=f"Account {i}", account_type="checking", balance=Decimal("100.00"), color="#000000")
        response = api_client_auth.get("/api/budget/accounts/")
        assert response.status_code == status.HTTP_200_OK
        assert "results" in response.data

    def test_credit_card_zero_balance(self, api_client_auth, budget_household):
        acc = Account.objects.create(household=budget_household, name="Zero Balance Card", account_type="credit_card", balance=Decimal("0.00"), credit_limit=Decimal("5000.00"), color="#FF0000")
        response = api_client_auth.get(f"/api/budget/accounts/{acc.id}/")
        assert response.status_code == status.HTTP_200_OK
        assert response.data["utilization"] == 0.0

    def test_credit_card_full_utilization(self, api_client_auth, budget_household):
        acc = Account.objects.create(household=budget_household, name="Full Card", account_type="credit_card", balance=Decimal("-5000.00"), credit_limit=Decimal("5000.00"), color="#FF0000")
        response = api_client_auth.get(f"/api/budget/accounts/{acc.id}/")
        assert response.status_code == status.HTTP_200_OK
        assert response.data["utilization"] == 100.0
        assert response.data["available_credit"] == "0.00"

    def test_account_ordering_by_name(self, api_client_auth, budget_household):
        Account.objects.create(household=budget_household, name="Zebra Account", account_type="checking", balance=Decimal("100.00"), color="#000000")
        Account.objects.create(household=budget_household, name="Apple Account", account_type="checking", balance=Decimal("100.00"), color="#000000")
        response = api_client_auth.get("/api/budget/accounts/?ordering=name")
        assert response.status_code == status.HTTP_200_OK

    def test_account_ordering_by_balance(self, api_client_auth, budget_household):
        response = api_client_auth.get("/api/budget/accounts/?ordering=balance")
        assert response.status_code == status.HTTP_200_OK

    def test_update_account_to_inactive(self, api_client_auth, budget_household):
        acc = Account.objects.create(household=budget_household, name="Toggle Account", account_type="checking", balance=Decimal("100.00"), is_active=True, color="#000000")
        data = {"is_active": False}
        response = api_client_auth.patch(f"/api/budget/accounts/{acc.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        acc.refresh_from_db()
        assert acc.is_active is False

    def test_multiple_account_types(self, api_client_auth, budget_household):
        account_types = ["checking", "savings", "cash", "credit_card", "investment", "loan", "mortgage", "other"]
        for at in account_types:
            data = {"household": budget_household.id, "name": f"{at.title()} Account", "account_type": at, "balance": "100.00", "color": "#000000"}
            response = api_client_auth.post("/api/budget/accounts/", data)
            assert response.status_code == status.HTTP_201_CREATED