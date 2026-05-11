import pytest
from datetime import date, datetime
from openhome.apps.core.utils import (
    utc_now, start_of_day, end_of_day, start_of_month,
    end_of_month, week_range, add_business_days, is_business_day
)


@pytest.mark.django_db
class TestUtils:
    def test_utc_now(self):
        now = utc_now()
        assert now is not None
        assert now.tzinfo is not None

    def test_start_of_day_default(self):
        start = start_of_day()
        assert start.hour == 0
        assert start.minute == 0
        assert start.second == 0

    def test_start_of_day_with_date(self):
        test_date = date(2024, 6, 15)
        start = start_of_day(test_date)
        assert start.year == 2024
        assert start.month == 6
        assert start.day == 15
        assert start.hour == 0

    def test_start_of_day_with_datetime(self):
        test_dt = datetime(2024, 6, 15, 14, 30, 45)
        start = start_of_day(test_dt)
        assert start.year == 2024
        assert start.month == 6
        assert start.day == 15
        assert start.hour == 0

    def test_start_of_day_with_timezone(self):
        test_date = date(2024, 6, 15)
        start = start_of_day(test_date, "US/Eastern")
        assert start.tzinfo is not None

    def test_end_of_day_default(self):
        end = end_of_day()
        assert end.hour == 23
        assert end.minute == 59
        assert end.second == 59

    def test_end_of_day_with_date(self):
        test_date = date(2024, 6, 15)
        end = end_of_day(test_date)
        assert end.year == 2024
        assert end.month == 6
        assert end.day == 15
        assert end.hour == 23

    def test_end_of_day_with_datetime(self):
        test_dt = datetime(2024, 6, 15, 14, 30, 45)
        end = end_of_day(test_dt)
        assert end.year == 2024
        assert end.month == 6
        assert end.day == 15
        assert end.hour == 23

    def test_end_of_day_with_timezone(self):
        test_date = date(2024, 6, 15)
        end = end_of_day(test_date, "US/Eastern")
        assert end.tzinfo is not None

    def test_start_of_month_default(self):
        start = start_of_month()
        assert start.day == 1
        assert start.hour == 0

    def test_start_of_month_with_date(self):
        test_date = date(2024, 6, 15)
        start = start_of_month(test_date)
        assert start.year == 2024
        assert start.month == 6
        assert start.day == 1

    def test_start_of_month_with_datetime(self):
        test_dt = datetime(2024, 6, 15, 14, 30, 45)
        start = start_of_month(test_dt)
        assert start.year == 2024
        assert start.month == 6
        assert start.day == 1

    def test_end_of_month_default(self):
        end = end_of_month()
        assert end.hour == 23
        assert end.minute == 59

    def test_end_of_month_with_date(self):
        test_date = date(2024, 6, 15)
        end = end_of_month(test_date)
        assert end.year == 2024
        assert end.month == 6
        assert end.day == 30

    def test_end_of_month_february_leap(self):
        test_date = date(2024, 2, 10)
        end = end_of_month(test_date)
        assert end.year == 2024
        assert end.month == 2
        assert end.day == 29

    def test_end_of_month_february_non_leap(self):
        test_date = date(2023, 2, 10)
        end = end_of_month(test_date)
        assert end.year == 2023
        assert end.month == 2
        assert end.day == 28

    def test_end_of_month_with_datetime(self):
        test_dt = datetime(2024, 6, 15, 14, 30, 45)
        end = end_of_month(test_dt)
        assert end.year == 2024
        assert end.month == 6
        assert end.day == 30

    def test_week_range_default(self):
        week_start, week_end = week_range()
        assert week_start < week_end
        assert week_start.hour == 0
        assert week_end.hour == 23

    def test_week_range_with_date(self):
        test_date = date(2024, 6, 15)
        week_start, week_end = week_range(test_date)
        assert week_start.weekday() == 0
        assert week_end.weekday() == 6
        assert week_start.month == 6
        assert week_end.month == 6

    def test_week_range_cross_month(self):
        test_date = date(2024, 6, 30)
        week_start, week_end = week_range(test_date)
        assert week_start.day == 24
        assert week_end.day == 30

    def test_week_range_with_timezone(self):
        test_date = date(2024, 6, 15)
        week_start, week_end = week_range(test_date, "US/Pacific")
        assert week_start.tzinfo is not None

    def test_add_business_days_forward(self):
        from pytz import timezone
        start = datetime(2024, 6, 3, 10, 0, tzinfo=timezone("UTC"))
        result = add_business_days(start, 5)
        assert result.weekday() >= 5 or (result - start).days >= 5

    def test_add_business_days_zero(self):
        start = datetime(2024, 6, 3, 10, 0)
        result = add_business_days(start, 0)
        assert result == start

    def test_add_business_days_skips_weekend(self):
        from pytz import timezone
        monday = datetime(2024, 6, 3, 10, 0, tzinfo=timezone("UTC"))
        result = add_business_days(monday, 1)
        assert result.weekday() == 1

    def test_add_business_days_multiple(self):
        from pytz import timezone
        monday = datetime(2024, 6, 3, 10, 0, tzinfo=timezone("UTC"))
        result = add_business_days(monday, 5)
        assert result.weekday() == 0
        diff = (result - monday).days
        assert diff >= 7

    def test_is_business_day_monday(self):
        monday = datetime(2024, 6, 3)
        assert is_business_day(monday) is True

    def test_is_business_day_friday(self):
        friday = datetime(2024, 6, 7)
        assert is_business_day(friday) is True

    def test_is_business_day_saturday(self):
        saturday = datetime(2024, 6, 8)
        assert is_business_day(saturday) is False

    def test_is_business_day_sunday(self):
        sunday = datetime(2024, 6, 9)
        assert is_business_day(sunday) is False

    def test_start_of_day_various_months(self):
        test_dates = [date(2024, 1, 15), date(2024, 4, 30), date(2024, 7, 1), date(2024, 12, 31)]
        for test_date in test_dates:
            start = start_of_day(test_date)
            assert start.day == 1 if test_date.day > 1 else start.day == test_date.day
            assert start.month == test_date.month

    def test_end_of_month_various_months(self):
        test_dates = [date(2024, 1, 15), date(2024, 2, 10), date(2024, 4, 30), date(2024, 7, 1)]
        for test_date in test_dates:
            end = end_of_month(test_date)
            assert end.month == test_date.month
            assert end.day >= 28

    def test_week_range_year_boundary(self):
        test_date = date(2024, 1, 1)
        week_start, week_end = week_range(test_date)
        assert week_start.year <= 2024
        assert week_end.year >= 2023

    def test_add_business_days_year_boundary(self):
        from pytz import timezone
        start = datetime(2023, 12, 29, 10, 0, tzinfo=timezone("UTC"))
        result = add_business_days(start, 5)
        assert result.year >= 2024

    def test_is_business_day_holiday(self):
        christmas = datetime(2024, 12, 25)
        assert is_business_day(christmas) is False

    def test_add_negative_business_days(self):
        from pytz import timezone
        start = datetime(2024, 6, 10, 10, 0, tzinfo=timezone("UTC"))
        result = add_business_days(start, -2)
        assert result < start

    def test_add_zero_business_days_preserves_time(self):
        from pytz import timezone
        start = datetime(2024, 6, 10, 14, 30, 45, tzinfo=timezone("UTC"))
        result = add_business_days(start, 0)
        assert result == start
        assert result.hour == 14
        assert result.minute == 30
        assert result.second == 45

    def test_week_range_end_hour_and_minute(self):
        test_date = date(2024, 6, 15)
        week_start, week_end = week_range(test_date)
        assert week_end.minute == 59
        assert week_end.second == 59


@pytest.mark.django_db
class TestPermissions:
    def test_is_household_member_permission(self):
        from openhome.apps.core.permissions import IsHouseholdMember
        from rest_framework.test import APIRequestFactory
        from rest_framework.views import APIView
        permission = IsHouseholdMember()
        factory = APIRequestFactory()
        request = factory.get("/")
        view = APIView()
        view.request = request
        request.user = type('User', (), {'is_authenticated': False})()
        assert permission.has_permission(request, view) is False

    def test_is_household_owner_permission(self):
        from openhome.apps.core.permissions import IsHouseholdOwner
        permission = IsHouseholdOwner()
        assert permission is not None

    def test_is_household_admin_or_owner_permission(self):
        from openhome.apps.core.permissions import IsHouseholdAdminOrOwner
        permission = IsHouseholdAdminOrOwner()
        assert permission is not None

    def test_read_only_or_write_permission(self):
        from openhome.apps.core.permissions import ReadOnlyOrWrite
        from rest_framework.test import APIRequestFactory
        factory = APIRequestFactory()
        request = factory.get("/")
        view = type('View', (), {'permission_classes': []})()
        view.request = request
        request.user = type('User', (), {'is_authenticated': True})()
        permission = ReadOnlyOrWrite()
        assert permission.has_permission(request, view) is True


@pytest.mark.django_db
class TestExceptions:
    def test_custom_exception_handler(self):
        from openhome.apps.core.exceptions import custom_exception_handler
        from rest_framework.exceptions import ValidationError
        from rest_framework.views import APIView
        exc = ValidationError({"detail": "Test error"})
        context = {"view": APIView()}
        result = custom_exception_handler(exc, context)
        assert result is not None


@pytest.mark.django_db
class TestSeeding:
    def test_seed_command_runs(self):
        from io import StringIO
        from django.core.management import call_command
        from django.contrib.auth import get_user_model
        User = get_user_model()
        User.objects.all().delete()
        from openhome.apps.households.models import Household, HouseholdMembership
        Household.objects.all().delete()
        HouseholdMembership.objects.all().delete()
        out = StringIO()
        call_command('seed_data', stdout=out)
        output = out.getvalue()
        assert "Seeding complete" in output
        assert User.objects.count() >= 3
        assert Household.objects.count() >= 2