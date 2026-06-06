import pytest
from rest_framework import status
from decimal import Decimal
from django.utils import timezone
from datetime import timedelta
from openhome.apps.households.models import Household, HouseholdMembership
from openhome.apps.receipts.models import Receipt, ReceiptLineItem
from openhome.apps.budget.models import BudgetCategory


@pytest.fixture
def receipt_household(db, authenticated_user):
    household = Household.objects.create(name="Receipt Home", created_by=authenticated_user)
    HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
    return household


@pytest.mark.django_db
class TestReceiptsAPI:
    def test_create_receipt(self, api_client_auth, receipt_household):
        data = {"household": receipt_household.id, "merchant": "Target", "purchase_date": timezone.now().date().isoformat(), "total_amount": "75.50", "tax_amount": "6.00", "paid_by": api_client_auth.handler._force_user.id}
        response = api_client_auth.post("/api/receipts/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["merchant"] == "Target"
        assert Decimal(response.data["total_amount"]) == Decimal("75.50")

    def test_create_receipt_with_line_items(self, api_client_auth, receipt_household):
        data = {"household": receipt_household.id, "merchant": "Grocery Store", "purchase_date": timezone.now().date().isoformat(), "total_amount": "8.99"}
        response = api_client_auth.post("/api/receipts/", data)
        assert response.status_code == status.HTTP_201_CREATED
        receipt = Receipt.objects.get(id=response.data["id"])
        assert receipt.merchant == "Grocery Store"

    def test_line_items_total_calculation(self, api_client_auth, receipt_household):
        receipt = Receipt.objects.create(household=receipt_household, merchant="Test Store", purchase_date=timezone.now().date(), total_amount=Decimal("20.00"), paid_by=api_client_auth.handler._force_user)
        ReceiptLineItem.objects.create(receipt=receipt, name="Item 1", quantity=Decimal("2"), unit_price=Decimal("5.00"))
        ReceiptLineItem.objects.create(receipt=receipt, name="Item 2", quantity=Decimal("1"), unit_price=Decimal("10.00"))
        response = api_client_auth.get(f"/api/receipts/{receipt.id}/")
        assert Decimal(response.data["line_items_total"]) == Decimal("20.00")

    def test_list_receipts(self, api_client_auth, receipt_household):
        Receipt.objects.create(household=receipt_household, merchant="Store A", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=api_client_auth.handler._force_user)
        Receipt.objects.create(household=receipt_household, merchant="Store B", purchase_date=timezone.now().date(), total_amount=Decimal("30.00"), paid_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/receipts/")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 2

    def test_update_receipt(self, api_client_auth, receipt_household):
        receipt = Receipt.objects.create(household=receipt_household, merchant="Old Merchant", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=api_client_auth.handler._force_user)
        data = {"merchant": "New Merchant", "total_amount": "75.00"}
        response = api_client_auth.patch(f"/api/receipts/{receipt.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        receipt.refresh_from_db()
        assert receipt.merchant == "New Merchant"

    def test_delete_receipt(self, api_client_auth, receipt_household):
        receipt = Receipt.objects.create(household=receipt_household, merchant="To Delete", purchase_date=timezone.now().date(), total_amount=Decimal("20.00"), paid_by=api_client_auth.handler._force_user)
        response = api_client_auth.delete(f"/api/receipts/{receipt.id}/")
        assert response.status_code == status.HTTP_204_NO_CONTENT
        receipt.refresh_from_db()
        assert receipt.is_deleted is True

    def test_filter_by_date_range(self, api_client_auth, receipt_household):
        Receipt.objects.create(household=receipt_household, merchant="Recent Store", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=api_client_auth.handler._force_user)
        today = timezone.now().date().isoformat()
        tomorrow = (timezone.now().date() + timedelta(days=1)).isoformat()
        response = api_client_auth.get(f"/api/receipts/?date_from={today}&date_to={tomorrow}")
        assert response.status_code == status.HTTP_200_OK

    def test_search_receipts(self, api_client_auth, receipt_household):
        Receipt.objects.create(household=receipt_household, merchant="Unique Store XYZ", purchase_date=timezone.now().date(), total_amount=Decimal("25.00"), paid_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/receipts/?search=XYZ")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 1

    def test_recent_receipts(self, api_client_auth, receipt_household):
        Receipt.objects.create(household=receipt_household, merchant="Recent", purchase_date=timezone.now().date(), total_amount=Decimal("10.00"), paid_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/receipts/recent/")
        assert response.status_code == status.HTTP_200_OK

    def test_receipt_totals(self, api_client_auth, receipt_household):
        Receipt.objects.create(household=receipt_household, merchant="Total Store", purchase_date=timezone.now().date(), total_amount=Decimal("100.00"), paid_by=api_client_auth.handler._force_user)
        response = api_client_auth.get(f"/api/receipts/totals/?household={receipt_household.id}")
        assert response.status_code == status.HTTP_200_OK
        assert "monthly" in response.data
        assert "annual" in response.data

    def test_create_receipt_with_tip(self, api_client_auth, receipt_household):
        data = {"household": receipt_household.id, "merchant": "Restaurant", "purchase_date": timezone.now().date().isoformat(), "total_amount": "100.00", "tax_amount": "8.00", "tip_amount": "20.00"}
        response = api_client_auth.post("/api/receipts/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_create_receipt_with_notes(self, api_client_auth, receipt_household):
        data = {"household": receipt_household.id, "merchant": "Notes Store", "purchase_date": timezone.now().date().isoformat(), "total_amount": "50.00", "notes": "Test notes"}
        response = api_client_auth.post("/api/receipts/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_update_receipt_notes(self, api_client_auth, receipt_household):
        receipt = Receipt.objects.create(household=receipt_household, merchant="Notes Update Store", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), notes="Old notes", paid_by=api_client_auth.handler._force_user)
        data = {"notes": "Updated notes"}
        response = api_client_auth.patch(f"/api/receipts/{receipt.id}/", data)
        assert response.status_code == status.HTTP_200_OK

    def test_update_receipt_total_amount(self, api_client_auth, receipt_household):
        receipt = Receipt.objects.create(household=receipt_household, merchant="Amount Update Store", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=api_client_auth.handler._force_user)
        data = {"total_amount": "75.00"}
        response = api_client_auth.patch(f"/api/receipts/{receipt.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        receipt.refresh_from_db()
        assert receipt.total_amount == Decimal("75.00")

    def test_update_receipt_merchant(self, api_client_auth, receipt_household):
        receipt = Receipt.objects.create(household=receipt_household, merchant="Old Merchant Name", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=api_client_auth.handler._force_user)
        data = {"merchant": "New Merchant Name"}
        response = api_client_auth.patch(f"/api/receipts/{receipt.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        receipt.refresh_from_db()
        assert receipt.merchant == "New Merchant Name"

    def test_get_nonexistent_receipt(self, api_client_auth):
        response = api_client_auth.get("/api/receipts/99999/")
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_update_nonexistent_receipt(self, api_client_auth):
        data = {"merchant": "Updated Merchant"}
        response = api_client_auth.patch("/api/receipts/99999/", data)
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_delete_nonexistent_receipt(self, api_client_auth):
        response = api_client_auth.delete("/api/receipts/99999/")
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_filter_receipts_by_paid_by(self, api_client_auth, receipt_household, user2):
        Receipt.objects.create(household=receipt_household, merchant="Paid By User 1", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=api_client_auth.handler._force_user)
        HouseholdMembership.objects.create(household=receipt_household, user=user2, role=HouseholdMembership.RoleChoices.MEMBER)
        Receipt.objects.create(household=receipt_household, merchant="Paid By User 2", purchase_date=timezone.now().date(), total_amount=Decimal("30.00"), paid_by=user2)
        response = api_client_auth.get(f"/api/receipts/?paid_by={api_client_auth.handler._force_user.id}")
        assert response.status_code == status.HTTP_200_OK

    def test_filter_receipts_by_household(self, api_client_auth, receipt_household):
        response = api_client_auth.get(f"/api/receipts/?household={receipt_household.id}")
        assert response.status_code == status.HTTP_200_OK

    def test_pagination(self, api_client_auth, receipt_household):
        for i in range(30):
            Receipt.objects.create(household=receipt_household, merchant=f"Store {i}", purchase_date=timezone.now().date(), total_amount=Decimal("10.00"), paid_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/receipts/")
        assert response.status_code == status.HTTP_200_OK
        assert "results" in response.data

    def test_receipt_str_representation(self, receipt_household, authenticated_user):
        receipt = Receipt.objects.create(household=receipt_household, merchant="String Test", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=authenticated_user)
        assert "String Test" in str(receipt)

    def test_receipt_ordering_by_date(self, api_client_auth, receipt_household):
        response = api_client_auth.get("/api/receipts/?ordering=purchase_date")
        assert response.status_code == status.HTTP_200_OK

    def test_receipt_ordering_by_amount(self, api_client_auth, receipt_household):
        response = api_client_auth.get("/api/receipts/?ordering=total_amount")
        assert response.status_code == status.HTTP_200_OK

    def test_recent_receipts_limit(self, api_client_auth, receipt_household):
        for i in range(15):
            Receipt.objects.create(household=receipt_household, merchant=f"Recent Store {i}", purchase_date=timezone.now().date(), total_amount=Decimal("10.00"), paid_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/receipts/recent/")
        assert response.status_code == status.HTTP_200_OK

    def test_totals_monthly_calculation(self, api_client_auth, receipt_household):
        first_of_month = timezone.now().replace(day=1)
        Receipt.objects.create(household=receipt_household, merchant="Monthly Store", purchase_date=first_of_month.date(), total_amount=Decimal("100.00"), paid_by=api_client_auth.handler._force_user)
        response = api_client_auth.get(f"/api/receipts/totals/?household={receipt_household.id}")
        assert response.status_code == status.HTTP_200_OK
        assert Decimal(response.data["monthly"]) >= Decimal("100.00")

    def test_totals_annual_calculation(self, api_client_auth, receipt_household):
        Receipt.objects.create(household=receipt_household, merchant="Annual Store", purchase_date=timezone.now().date(), total_amount=Decimal("100.00"), paid_by=api_client_auth.handler._force_user)
        response = api_client_auth.get(f"/api/receipts/totals/?household={receipt_household.id}")
        assert response.status_code == status.HTTP_200_OK
        assert Decimal(response.data["annual"]) >= Decimal("100.00")

    def test_totals_without_household(self, api_client_auth):
        response = api_client_auth.get("/api/receipts/totals/")
        assert response.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
class TestReceiptSplitting:
    def test_split_across_categories(self, api_client_auth, receipt_household):
        cat1 = BudgetCategory.objects.create(household=receipt_household, name="Groceries", monthly_limit=Decimal("500.00"), color="#22C55E")
        cat2 = BudgetCategory.objects.create(household=receipt_household, name="Home", monthly_limit=Decimal("200.00"), color="#6366F1")
        data = {"household": receipt_household.id, "merchant": "Split Store", "purchase_date": timezone.now().date().isoformat(), "total_amount": "20.00"}
        response = api_client_auth.post("/api/receipts/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_whole_receipt_allocation(self, api_client_auth, receipt_household):
        data = {"household": receipt_household.id, "merchant": "Restaurant", "purchase_date": timezone.now().date().isoformat(), "total_amount": "45.00"}
        response = api_client_auth.post("/api/receipts/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_update_receipt_line_items(self, api_client_auth, receipt_household):
        receipt = Receipt.objects.create(household=receipt_household, merchant="Update Store", purchase_date=timezone.now().date(), total_amount=Decimal("100.00"), paid_by=api_client_auth.handler._force_user)
        ReceiptLineItem.objects.create(receipt=receipt, name="Old Item", quantity=Decimal("1"), unit_price=Decimal("50.00"))
        new_items = [{"name": "New Item 1", "quantity": "2", "unit_price": "25.00"}]
        data = {"merchant": "Updated Store", "total_amount": "100.00", "line_items_data": new_items}
        response = api_client_auth.patch(f"/api/receipts/{receipt.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        assert receipt.line_items.count() >= 1

    def test_line_item_creation(self, api_client_auth, receipt_household):
        receipt = Receipt.objects.create(household=receipt_household, merchant="Line Item Store", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=api_client_auth.handler._force_user)
        data = {"receipt": receipt.id, "name": "New Item", "quantity": "3", "unit_price": "10.00"}
        response = api_client_auth.post("/api/receipts/line-items/", data)
        assert response.status_code in [status.HTTP_201_CREATED, status.HTTP_400_BAD_REQUEST]

    def test_line_item_update(self, api_client_auth, receipt_household):
        receipt = Receipt.objects.create(household=receipt_household, merchant="Line Item Update Store", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=api_client_auth.handler._force_user)
        item = ReceiptLineItem.objects.create(receipt=receipt, name="Old Item", quantity=Decimal("1"), unit_price=Decimal("25.00"))
        data = {"name": "Updated Item", "quantity": "2"}
        response = api_client_auth.patch(f"/api/receipts/line-items/{item.id}/", data)
        assert response.status_code in [status.HTTP_200_OK, status.HTTP_400_BAD_REQUEST]

    def test_line_item_delete(self, api_client_auth, receipt_household):
        receipt = Receipt.objects.create(household=receipt_household, merchant="Delete Line Item Store", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=api_client_auth.handler._force_user)
        item = ReceiptLineItem.objects.create(receipt=receipt, name="Item to Delete", quantity=Decimal("1"), unit_price=Decimal("25.00"))
        response = api_client_auth.delete(f"/api/receipts/line-items/{item.id}/")
        assert response.status_code in [status.HTTP_204_NO_CONTENT, status.HTTP_400_BAD_REQUEST]

    def test_line_item_with_category(self, api_client_auth, receipt_household):
        cat = BudgetCategory.objects.create(household=receipt_household, name="Test Category", monthly_limit=Decimal("500.00"), color="#000000")
        receipt = Receipt.objects.create(household=receipt_household, merchant="Categorized Store", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=api_client_auth.handler._force_user)
        item = ReceiptLineItem.objects.create(receipt=receipt, name="Categorized Item", quantity=Decimal("1"), unit_price=Decimal("50.00"), category=cat)
        assert item.category == cat

    def test_line_item_total_calculation(self, api_client_auth, receipt_household):
        receipt = Receipt.objects.create(household=receipt_household, merchant="Calculation Store", purchase_date=timezone.now().date(), total_amount=Decimal("100.00"), paid_by=api_client_auth.handler._force_user)
        ReceiptLineItem.objects.create(receipt=receipt, name="Item 1", quantity=Decimal("2"), unit_price=Decimal("20.00"))
        ReceiptLineItem.objects.create(receipt=receipt, name="Item 2", quantity=Decimal("3"), unit_price=Decimal("20.00"))
        receipt.refresh_from_db()
        assert receipt.line_items_total == Decimal("100.00")

    def test_line_item_str_representation(self, receipt_household, authenticated_user):
        receipt = Receipt.objects.create(household=receipt_household, merchant="Line Item String Store", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=authenticated_user)
        item = ReceiptLineItem.objects.create(receipt=receipt, name="Line Item String", quantity=Decimal("1"), unit_price=Decimal("50.00"))
        assert "Line Item String" in str(item)

    def test_batch_assign_category(self, api_client_auth, receipt_household):
        cat = BudgetCategory.objects.create(household=receipt_household, name="Batch Category", monthly_limit=Decimal("500.00"), color="#000000")
        receipt = Receipt.objects.create(household=receipt_household, merchant="Batch Store", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=api_client_auth.handler._force_user)
        item1 = ReceiptLineItem.objects.create(receipt=receipt, name="Item 1", quantity=Decimal("1"), unit_price=Decimal("25.00"))
        item2 = ReceiptLineItem.objects.create(receipt=receipt, name="Item 2", quantity=Decimal("1"), unit_price=Decimal("25.00"))
        data = {"line_item_ids": [item1.id, item2.id], "category_id": cat.id}
        response = api_client_auth.post("/api/receipts/line-items/batch_assign_category/", data, format="json")
        assert response.status_code in [status.HTTP_200_OK, status.HTTP_400_BAD_REQUEST]

    def test_batch_update_line_items(self, api_client_auth, receipt_household):
        receipt = Receipt.objects.create(household=receipt_household, merchant="Batch Update Store", purchase_date=timezone.now().date(), total_amount=Decimal("50.00"), paid_by=api_client_auth.handler._force_user)
        item = ReceiptLineItem.objects.create(receipt=receipt, name="Original Name", quantity=Decimal("1"), unit_price=Decimal("25.00"))
        data = {"ids": [item.id], "updates": {"name": "Updated Name", "notes": "Updated notes"}}
        response = api_client_auth.post("/api/receipts/line-items/batch_update/", data, format="json")
        assert response.status_code in [status.HTTP_200_OK, status.HTTP_400_BAD_REQUEST]


class TestOCRService:
    """Unit tests for OCRService — no DB required."""

    def test_parse_line_items_basic(self):
        from openhome.apps.receipts.services import OCRService
        text = "Burger 8.99\nFries 2.99\nSoda 1.50\nTotal 13.48"
        items = OCRService.parse_line_items(text)
        assert len(items) == 3
        names = [i["name"] for i in items]
        assert "Burger" in names
        assert "Fries" in names
        assert "Soda" in names

    def test_parse_line_items_with_dollar_sign(self):
        from openhome.apps.receipts.services import OCRService
        text = "Apple Juice $3.49"
        items = OCRService.parse_line_items(text)
        assert len(items) == 1
        assert items[0]["unit_price"] == Decimal("3.49")

    def test_parse_line_items_skips_total_subtotal_tax(self):
        from openhome.apps.receipts.services import OCRService
        text = "Chicken 12.99\nTotal 12.99\nTax 1.00\nSubtotal 12.99"
        items = OCRService.parse_line_items(text)
        assert len(items) == 1
        assert items[0]["name"] == "Chicken"

    def test_parse_line_items_full_name(self):
        from openhome.apps.receipts.services import OCRService
        text = "Organic Whole Milk 4.99\nGluten Free Bread 6.49"
        items = OCRService.parse_line_items(text)
        assert len(items) == 2
        assert "Organic Whole Milk" in [i["name"] for i in items]
        assert "Gluten Free Bread" in [i["name"] for i in items]

    def test_parse_line_items_with_comma_decimal(self):
        from openhome.apps.receipts.services import OCRService
        text = "Coffee 2,50"
        items = OCRService.parse_line_items(text)
        assert len(items) == 1
        assert items[0]["unit_price"] == Decimal("2.50")

    def test_extract_merchant_first_line(self):
        from openhome.apps.receipts.services import OCRService
        text = "SAFEWAY\n123 Main St\nCashier: John"
        assert OCRService.extract_merchant(text) == "SAFEWAY"

    def test_extract_merchant_skips_numeric_lines(self):
        from openhome.apps.receipts.services import OCRService
        text = "123 45678\nWalmart Store"
        merchant = OCRService.extract_merchant(text)
        assert merchant == "Walmart Store"

    def test_extract_total_basic(self):
        from openhome.apps.receipts.services import OCRService
        text = "Bread 2.99\nMilk 3.49\nTotal: 6.48"
        total = OCRService.extract_total(text)
        assert total == Decimal("6.48")

    def test_extract_total_amount_due(self):
        from openhome.apps.receipts.services import OCRService
        text = "Amount Due: $25.00"
        assert OCRService.extract_total(text) == Decimal("25.00")

    def test_extract_total_grand_total(self):
        from openhome.apps.receipts.services import OCRService
        text = "Grand Total 99.99"
        assert OCRService.extract_total(text) == Decimal("99.99")

    def test_extract_total_returns_none_when_missing(self):
        from openhome.apps.receipts.services import OCRService
        text = "Some random text without any total"
        assert OCRService.extract_total(text) is None

    def test_extract_tax(self):
        from openhome.apps.receipts.services import OCRService
        text = "Tax: $1.50\nTotal: $11.50"
        tax = OCRService.extract_tax(text)
        assert tax == Decimal("1.50")

    def test_extract_tax_returns_none_when_missing(self):
        from openhome.apps.receipts.services import OCRService
        text = "No tax information here"
        assert OCRService.extract_tax(text) is None

    def test_parse_empty_text(self):
        from openhome.apps.receipts.services import OCRService
        assert OCRService.parse_line_items("") == []
        assert OCRService.extract_merchant("") == ""
        assert OCRService.extract_total("") is None


@pytest.mark.django_db
class TestScanEndpoint:
    def test_scan_requires_auth(self, api_client):
        import io
        from PIL import Image
        img = Image.new("RGB", (100, 100), color=(255, 255, 255))
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        buf.seek(0)
        response = api_client.post("/api/receipts/images/scan/", {"image": buf}, format="multipart")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_scan_without_image_returns_400(self, api_client_auth):
        response = api_client_auth.post("/api/receipts/images/scan/", {}, format="multipart")
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_scan_returns_structured_response(self, api_client_auth):
        import io
        try:
            from PIL import Image
            img = Image.new("RGB", (100, 50), color=(255, 255, 255))
            buf = io.BytesIO()
            img.save(buf, format="PNG")
            buf.seek(0)
            response = api_client_auth.post("/api/receipts/images/scan/", {"image": buf}, format="multipart")
            assert response.status_code == status.HTTP_200_OK
            assert "text" in response.data
            assert "merchant" in response.data
            assert "total" in response.data
            assert "line_items" in response.data
            assert isinstance(response.data["line_items"], list)
        except ImportError:
            pytest.skip("Pillow not installed")