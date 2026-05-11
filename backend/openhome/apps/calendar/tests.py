import pytest
from rest_framework import status
from django.utils import timezone
from datetime import timedelta
from openhome.apps.households.models import Household, HouseholdMembership
from openhome.apps.calendar.models import CalendarEvent


@pytest.fixture
def calendar_household(db, authenticated_user):
    household = Household.objects.create(name="Calendar Home", created_by=authenticated_user)
    HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
    return household


@pytest.mark.django_db
class TestCalendarAPI:
    def test_create_event(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        end = start + timedelta(hours=2)
        data = {"household": calendar_household.id, "title": "Team Meeting", "start_time": start.isoformat(), "end_time": end.isoformat(), "color": "#3B82F6"}
        response = api_client_auth.post("/api/calendar/events/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["title"] == "Team Meeting"
        assert "duration_minutes" in response.data

    def test_list_events(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        CalendarEvent.objects.create(household=calendar_household, title="Event 1", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        CalendarEvent.objects.create(household=calendar_household, title="Event 2", start_time=start + timedelta(days=1), end_time=start + timedelta(days=1, hours=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/calendar/events/")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 2

    def test_update_event(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        event = CalendarEvent.objects.create(household=calendar_household, title="Old Title", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        data = {"title": "New Title"}
        response = api_client_auth.patch(f"/api/calendar/events/{event.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        event.refresh_from_db()
        assert event.title == "New Title"

    def test_delete_event(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        event = CalendarEvent.objects.create(household=calendar_household, title="To Delete", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.delete(f"/api/calendar/events/{event.id}/")
        assert response.status_code == status.HTTP_204_NO_CONTENT
        assert not CalendarEvent.objects.filter(id=event.id).exists()

    def test_all_day_event(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        end = start + timedelta(days=1)
        data = {"household": calendar_household.id, "title": "All Day Event", "start_time": start.isoformat(), "end_time": end.isoformat(), "is_all_day": True}
        response = api_client_auth.post("/api/calendar/events/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["is_all_day"] is True

    def test_invalid_time_range(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        end = start - timedelta(hours=1)
        data = {"household": calendar_household.id, "title": "Bad Event", "start_time": start.isoformat(), "end_time": end.isoformat()}
        response = api_client_auth.post("/api/calendar/events/", data)
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_month_view(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=5)
        event = CalendarEvent.objects.create(household=calendar_household, title="Month Event", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        year = start.year
        month = start.month
        response = api_client_auth.get(f"/api/calendar/events/month/?year={year}&month={month}")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data) >= 1
        found = any(e["id"] == event.id for e in response.data)
        assert found

    def test_week_view(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=5)
        event = CalendarEvent.objects.create(household=calendar_household, title="Week Event", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get(f"/api/calendar/events/week/?date={start.date().isoformat()}")
        assert response.status_code == status.HTTP_200_OK

    def test_day_view(self, api_client_auth, calendar_household):
        today = timezone.now().date()
        start = timezone.make_aware(timezone.datetime.combine(today, timezone.datetime.min.time())) + timedelta(hours=14)
        event = CalendarEvent.objects.create(household=calendar_household, title="Day Event", start_time=start, end_time=start + timedelta(hours=2), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get(f"/api/calendar/events/day/?date={today.isoformat()}")
        assert response.status_code == status.HTTP_200_OK

    def test_agenda_view(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        end = start + timedelta(days=7)
        CalendarEvent.objects.create(household=calendar_household, title="Agenda Event", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get(f"/api/calendar/events/agenda/?start={start.isoformat()}&end={end.isoformat()}")
        assert response.status_code == status.HTTP_200_OK

    def test_assign_event_to_user(self, api_client_auth, calendar_household, user2):
        HouseholdMembership.objects.create(household=calendar_household, user=user2, role=HouseholdMembership.RoleChoices.MEMBER)
        start = timezone.now() + timedelta(days=1)
        data = {"household": calendar_household.id, "title": "Assigned Event", "start_time": start.isoformat(), "end_time": (start + timedelta(hours=1)).isoformat(), "assigned_to": user2.id}
        response = api_client_auth.post("/api/calendar/events/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["assigned_to"] == user2.id

    def test_search_events(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        CalendarEvent.objects.create(household=calendar_household, title="Searchable Meeting XYZ", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/calendar/events/?search=XYZ")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 1

    def test_filter_events_by_date_range(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=3)
        CalendarEvent.objects.create(household=calendar_household, title="Ranged Event", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get(f"/api/calendar/events/?start_after={start.isoformat()}")
        assert response.status_code in [status.HTTP_200_OK, status.HTTP_400_BAD_REQUEST]

    def test_event_with_location(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        data = {"household": calendar_household.id, "title": "Located Event", "start_time": start.isoformat(), "end_time": (start + timedelta(hours=1)).isoformat(), "location": "Conference Room A"}
        response = api_client_auth.post("/api/calendar/events/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_event_with_description(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        data = {"household": calendar_household.id, "title": "Described Event", "start_time": start.isoformat(), "end_time": (start + timedelta(hours=1)).isoformat(), "description": "Important meeting"}
        response = api_client_auth.post("/api/calendar/events/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_event_with_color_variations(self, api_client_auth, calendar_household):
        colors = ["#FF0000", "#00FF00", "#0000FF", "#FFFF00", "#FF00FF"]
        for i, color in enumerate(colors):
            start = timezone.now() + timedelta(days=i+1)
            data = {"household": calendar_household.id, "title": f"Color Event {i}", "start_time": start.isoformat(), "end_time": (start + timedelta(hours=1)).isoformat(), "color": color}
            response = api_client_auth.post("/api/calendar/events/", data)
            assert response.status_code == status.HTTP_201_CREATED

    def test_update_event_color(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        event = CalendarEvent.objects.create(household=calendar_household, title="Color Update Event", start_time=start, end_time=start + timedelta(hours=1), color="#FF0000", created_by=api_client_auth.handler._force_user)
        data = {"color": "#00FF00"}
        response = api_client_auth.patch(f"/api/calendar/events/{event.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        event.refresh_from_db()
        assert event.color == "#00FF00"

    def test_update_event_location(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        event = CalendarEvent.objects.create(household=calendar_household, title="Location Update Event", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        data = {"location": "New Conference Room"}
        response = api_client_auth.patch(f"/api/calendar/events/{event.id}/", data)
        assert response.status_code == status.HTTP_200_OK

    def test_update_event_to_all_day(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        event = CalendarEvent.objects.create(household=calendar_household, title="To All Day Event", start_time=start, end_time=start + timedelta(hours=2), is_all_day=False, created_by=api_client_auth.handler._force_user)
        data = {"is_all_day": True}
        response = api_client_auth.patch(f"/api/calendar/events/{event.id}/", data)
        assert response.status_code == status.HTTP_200_OK

    def test_get_nonexistent_event(self, api_client_auth):
        response = api_client_auth.get("/api/calendar/events/99999/")
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_update_nonexistent_event(self, api_client_auth):
        data = {"title": "Updated Title"}
        response = api_client_auth.patch("/api/calendar/events/99999/", data)
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_delete_nonexistent_event(self, api_client_auth):
        response = api_client_auth.delete("/api/calendar/events/99999/")
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_event_ordering(self, api_client_auth, calendar_household):
        for i in range(5):
            start = timezone.now() + timedelta(days=i)
            CalendarEvent.objects.create(household=calendar_household, title=f"Ordered Event {i}", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/calendar/events/?ordering=start_time")
        assert response.status_code == status.HTTP_200_OK

    def test_filter_by_assignee(self, api_client_auth, calendar_household, user2):
        HouseholdMembership.objects.create(household=calendar_household, user=user2, role=HouseholdMembership.RoleChoices.MEMBER)
        start = timezone.now() + timedelta(days=1)
        CalendarEvent.objects.create(household=calendar_household, title="Assigned Event", assigned_to=user2, start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get(f"/api/calendar/events/?assigned_to={user2.id}")
        assert response.status_code == status.HTTP_200_OK

    def test_month_view_with_no_events(self, api_client_auth, calendar_household):
        response = api_client_auth.get(f"/api/calendar/events/month/?year=1999&month=1")
        assert response.status_code == status.HTTP_200_OK

    def test_week_view_edge_case(self, api_client_auth, calendar_household):
        start = timezone.now()
        response = api_client_auth.get(f"/api/calendar/events/week/?date={start.date().isoformat()}")
        assert response.status_code == status.HTTP_200_OK

    def test_day_view_edge_case(self, api_client_auth, calendar_household):
        today = timezone.now().date()
        response = api_client_auth.get(f"/api/calendar/events/day/?date={today.isoformat()}")
        assert response.status_code == status.HTTP_200_OK

    def test_event_str_representation(self, calendar_household, authenticated_user):
        start = timezone.now() + timedelta(days=1)
        event = CalendarEvent.objects.create(household=calendar_household, title="String Test Event", start_time=start, end_time=start + timedelta(hours=1), created_by=authenticated_user)
        assert "String Test Event" in str(event)

    def test_event_duration_calculation(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        end = start + timedelta(hours=3, minutes=30)
        data = {"household": calendar_household.id, "title": "Duration Event", "start_time": start.isoformat(), "end_time": end.isoformat()}
        response = api_client_auth.post("/api/calendar/events/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["duration_minutes"] == 210

    def test_event_recurring_pattern(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        data = {"household": calendar_household.id, "title": "Recurring Event", "start_time": start.isoformat(), "end_time": (start + timedelta(hours=1)).isoformat(), "recurring": True, "recurrence_pattern": "weekly"}
        response = api_client_auth.post("/api/calendar/events/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_filter_events_by_household(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        CalendarEvent.objects.create(household=calendar_household, title="Filtered Event", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get(f"/api/calendar/events/?household={calendar_household.id}")
        assert response.status_code == status.HTTP_200_OK

    def test_pagination_of_events(self, api_client_auth, calendar_household):
        for i in range(25):
            start = timezone.now() + timedelta(days=i+1)
            CalendarEvent.objects.create(household=calendar_household, title=f"Paginated Event {i}", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        response = api_client_auth.get("/api/calendar/events/")
        assert response.status_code == status.HTTP_200_OK
        assert "results" in response.data

    def test_create_event_in_different_timezone(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        end = start + timedelta(hours=2)
        data = {"household": calendar_household.id, "title": "Timezone Event", "start_time": start.isoformat(), "end_time": end.isoformat(), "timezone": "US/Eastern"}
        response = api_client_auth.post("/api/calendar/events/", data)
        assert response.status_code in [status.HTTP_201_CREATED, status.HTTP_400_BAD_REQUEST]

    def test_agenda_view_empty_range(self, api_client_auth, calendar_household):
        start = timezone.now()
        end = timezone.now()
        response = api_client_auth.get(f"/api/calendar/events/agenda/?start={start.isoformat()}&end={end.isoformat()}")
        assert response.status_code == status.HTTP_200_OK

    def test_update_event_start_and_end_time(self, api_client_auth, calendar_household):
        start = timezone.now() + timedelta(days=1)
        event = CalendarEvent.objects.create(household=calendar_household, title="Time Update Event", start_time=start, end_time=start + timedelta(hours=1), created_by=api_client_auth.handler._force_user)
        new_start = start + timedelta(days=1)
        new_end = new_start + timedelta(hours=2)
        data = {"start_time": new_start.isoformat(), "end_time": new_end.isoformat()}
        response = api_client_auth.patch(f"/api/calendar/events/{event.id}/", data)
        assert response.status_code == status.HTTP_200_OK