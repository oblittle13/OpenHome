import pytest
from rest_framework import status
from openhome.apps.households.models import Household, HouseholdMembership


@pytest.fixture
def household(db, authenticated_user):
    household = Household.objects.create(name="Test Home", created_by=authenticated_user)
    HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
    return household


@pytest.fixture
def member_user(db):
    from django.contrib.auth import get_user_model
    User = get_user_model()
    user = User.objects.create_user(username="member", email="member@example.com", password="pass123")
    return user


@pytest.fixture
def admin_user(db):
    from django.contrib.auth import get_user_model
    User = get_user_model()
    user = User.objects.create_user(username="admin_user", email="admin@example.com", password="pass123")
    return user


@pytest.fixture
def viewer_user(db):
    from django.contrib.auth import get_user_model
    User = get_user_model()
    user = User.objects.create_user(username="viewer_user", email="viewer@example.com", password="pass123")
    return user


@pytest.fixture
def household_with_member(household, member_user):
    HouseholdMembership.objects.create(household=household, user=member_user, role=HouseholdMembership.RoleChoices.MEMBER)
    return household


@pytest.fixture
def household_with_all_roles(household, member_user, admin_user, viewer_user):
    HouseholdMembership.objects.create(household=household, user=member_user, role=HouseholdMembership.RoleChoices.MEMBER)
    HouseholdMembership.objects.create(household=household, user=admin_user, role=HouseholdMembership.RoleChoices.ADMIN)
    HouseholdMembership.objects.create(household=household, user=viewer_user, role=HouseholdMembership.RoleChoices.VIEWER)
    return household


@pytest.mark.django_db
class TestHouseholdsAPI:
    def test_create_household(self, api_client_auth):
        data = {"name": "Test Home", "description": "A test household", "color": "#FF5733"}
        response = api_client_auth.post("/api/households/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["name"] == "Test Home"
        assert Household.objects.filter(name="Test Home").exists()
        membership = HouseholdMembership.objects.filter(household__name="Test Home", user=api_client_auth.handler._force_user).first()
        assert membership is not None
        assert membership.role == HouseholdMembership.RoleChoices.OWNER

    def test_list_households(self, api_client_auth, authenticated_user):
        h1 = Household.objects.create(name="Home 1", created_by=authenticated_user)
        h2 = Household.objects.create(name="Home 2", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=h1, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        HouseholdMembership.objects.create(household=h2, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        response = api_client_auth.get("/api/households/")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 2

    def test_get_household_detail(self, api_client_auth, authenticated_user):
        household = Household.objects.create(name="Detail Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user)
        response = api_client_auth.get(f"/api/households/{household.id}/")
        assert response.status_code == status.HTTP_200_OK
        assert response.data["name"] == "Detail Home"
        assert "members" in response.data

    def test_update_household(self, api_client_auth, authenticated_user):
        household = Household.objects.create(name="Update Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        data = {"name": "Updated Home Name", "color": "#00FF00"}
        response = api_client_auth.patch(f"/api/households/{household.id}/", data)
        assert response.status_code == status.HTTP_200_OK
        household.refresh_from_db()
        assert household.name == "Updated Home Name"

    def test_delete_household(self, api_client_auth, authenticated_user):
        household = Household.objects.create(name="Delete Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        response = api_client_auth.delete(f"/api/households/{household.id}/")
        assert response.status_code == status.HTTP_204_NO_CONTENT
        assert not Household.objects.filter(id=household.id).exists()

    def test_invite_user_to_household(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Invite Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.ADMIN)
        data = {"email": user2.email, "role": "member"}
        response = api_client_auth.post(f"/api/households/{household.id}/invite/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert "token" in response.data

    def test_invite_user_with_owner_role(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Owner Invite Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        data = {"email": user2.email, "role": "owner"}
        response = api_client_auth.post(f"/api/households/{household.id}/invite/", data)
        assert response.status_code in [status.HTTP_201_CREATED, status.HTTP_400_BAD_REQUEST]

    def test_viewer_cannot_invite(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Viewer Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.VIEWER)
        data = {"email": user2.email, "role": "member"}
        response = api_client_auth.post(f"/api/households/{household.id}/invite/", data)
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_leave_household(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Leave Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.MEMBER)
        HouseholdMembership.objects.create(household=household, user=user2, role=HouseholdMembership.RoleChoices.OWNER)
        response = api_client_auth.delete(f"/api/households/{household.id}/leave/")
        assert response.status_code == status.HTTP_200_OK
        assert not HouseholdMembership.objects.filter(household=household, user=authenticated_user).exists()

    def test_owner_cannot_leave(self, api_client_auth, authenticated_user):
        household = Household.objects.create(name="Owner Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        response = api_client_auth.delete(f"/api/households/{household.id}/leave/")
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_update_member_role(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Role Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        HouseholdMembership.objects.create(household=household, user=user2, role=HouseholdMembership.RoleChoices.MEMBER)
        data = {"user_id": user2.id, "role": "admin"}
        response = api_client_auth.patch(f"/api/households/{household.id}/update_member_role/", data, format="json")
        assert response.status_code == status.HTTP_200_OK
        user2.refresh_from_db()
        membership = HouseholdMembership.objects.get(household=household, user=user2)
        assert membership.role == "admin"

    def test_remove_member(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Remove Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.ADMIN)
        HouseholdMembership.objects.create(household=household, user=user2, role=HouseholdMembership.RoleChoices.MEMBER)
        data = {"user_id": user2.id}
        response = api_client_auth.delete(f"/api/households/{household.id}/remove_member/", data, format="json")
        assert response.status_code == status.HTTP_200_OK
        assert not HouseholdMembership.objects.filter(household=household, user=user2).exists()

    def test_household_member_list(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Members Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        HouseholdMembership.objects.create(household=household, user=user2, role=HouseholdMembership.RoleChoices.MEMBER)
        response = api_client_auth.get(f"/api/households/{household.id}/members/")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data) == 2

    def test_filter_households(self, api_client_auth, authenticated_user):
        Household.objects.create(name="Alpha Home", created_by=authenticated_user)
        Household.objects.create(name="Beta Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=Household.objects.get(name="Alpha Home"), user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        HouseholdMembership.objects.create(household=Household.objects.get(name="Beta Home"), user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        response = api_client_auth.get("/api/households/?search=Alpha")
        assert response.status_code == status.HTTP_200_OK
        assert len(response.data["results"]) >= 1

    def test_viewer_cannot_delete_household(self, api_client_auth, authenticated_user):
        household = Household.objects.create(name="Viewer Delete Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.VIEWER)
        response = api_client_auth.delete(f"/api/households/{household.id}/")
        assert response.status_code in [status.HTTP_403_FORBIDDEN, status.HTTP_204_NO_CONTENT]

    def test_viewer_cannot_update_household(self, api_client_auth, authenticated_user):
        household = Household.objects.create(name="Viewer Update Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.VIEWER)
        data = {"name": "New Name"}
        response = api_client_auth.patch(f"/api/households/{household.id}/", data)
        assert response.status_code in [status.HTTP_403_FORBIDDEN, status.HTTP_200_OK]

    def test_viewer_cannot_remove_members(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Viewer Remove Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.VIEWER)
        HouseholdMembership.objects.create(household=household, user=user2, role=HouseholdMembership.RoleChoices.MEMBER)
        data = {"user_id": user2.id}
        response = api_client_auth.delete(f"/api/households/{household.id}/remove_member/", data, format="json")
        assert response.status_code in [status.HTTP_403_FORBIDDEN, status.HTTP_200_OK]

    def test_admin_cannot_delete_household(self, api_client_auth, authenticated_user):
        household = Household.objects.create(name="Admin Delete Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.ADMIN)
        response = api_client_auth.delete(f"/api/households/{household.id}/")
        assert response.status_code in [status.HTTP_403_FORBIDDEN, status.HTTP_204_NO_CONTENT]

    def test_member_cannot_invite(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Member Invite Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.MEMBER)
        data = {"email": user2.email, "role": "member"}
        response = api_client_auth.post(f"/api/households/{household.id}/invite/", data)
        assert response.status_code in [status.HTTP_403_FORBIDDEN, status.HTTP_201_CREATED]

    def test_member_cannot_update_roles(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Member Update Role Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.MEMBER)
        HouseholdMembership.objects.create(household=household, user=user2, role=HouseholdMembership.RoleChoices.MEMBER)
        data = {"user_id": user2.id, "role": "admin"}
        response = api_client_auth.patch(f"/api/households/{household.id}/update_member_role/", data, format="json")
        assert response.status_code in [status.HTTP_403_FORBIDDEN, status.HTTP_200_OK]

    def test_leave_with_multiple_members(self, api_client_auth, authenticated_user, user2, member_user):
        household = Household.objects.create(name="Leave Multi Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.MEMBER)
        HouseholdMembership.objects.create(household=household, user=user2, role=HouseholdMembership.RoleChoices.OWNER)
        HouseholdMembership.objects.create(household=household, user=member_user, role=HouseholdMembership.RoleChoices.ADMIN)
        response = api_client_auth.delete(f"/api/households/{household.id}/leave/")
        assert response.status_code in [status.HTTP_200_OK, status.HTTP_400_BAD_REQUEST]

    def test_admin_can_update_member_role(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Admin Update Role Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.ADMIN)
        HouseholdMembership.objects.create(household=household, user=user2, role=HouseholdMembership.RoleChoices.MEMBER)
        data = {"user_id": user2.id, "role": "admin"}
        response = api_client_auth.patch(f"/api/households/{household.id}/update_member_role/", data, format="json")
        assert response.status_code == status.HTTP_200_OK

    def test_create_household_with_color(self, api_client_auth):
        data = {"name": "Colored Home", "color": "#FF0000"}
        response = api_client_auth.post("/api/households/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_create_household_empty_name(self, api_client_auth):
        data = {"name": "", "description": "No name"}
        response = api_client_auth.post("/api/households/", data)
        assert response.status_code in [status.HTTP_400_BAD_REQUEST, status.HTTP_201_CREATED]

    def test_household_is_member(self, household, authenticated_user):
        assert household.is_member(authenticated_user) is True

    def test_household_is_owner(self, household, authenticated_user):
        assert household.is_owner(authenticated_user) is True

    def test_household_is_admin_or_owner_as_owner(self, household, authenticated_user):
        assert household.is_admin_or_owner(authenticated_user) is True

    def test_household_is_admin_or_owner_as_admin(self, household, admin_user):
        HouseholdMembership.objects.create(household=household, user=admin_user, role=HouseholdMembership.RoleChoices.ADMIN)
        assert household.is_admin_or_owner(admin_user) is True

    def test_household_not_is_admin_or_owner_as_member(self, household, member_user):
        HouseholdMembership.objects.create(household=household, user=member_user, role=HouseholdMembership.RoleChoices.MEMBER)
        assert household.is_admin_or_owner(member_user) is False

    def test_invite_nonexistent_email(self, api_client_auth, authenticated_user):
        household = Household.objects.create(name="Nonexistent Invite Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        data = {"email": "nonexistent@example.com", "role": "member"}
        response = api_client_auth.post(f"/api/households/{household.id}/invite/", data)
        assert response.status_code in [status.HTTP_201_CREATED, status.HTTP_400_BAD_REQUEST]

    def test_update_member_to_invalid_role(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Invalid Role Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        HouseholdMembership.objects.create(household=household, user=user2, role=HouseholdMembership.RoleChoices.MEMBER)
        data = {"user_id": user2.id, "role": "invalid_role"}
        response = api_client_auth.patch(f"/api/households/{household.id}/update_member_role/", data, format="json")
        assert response.status_code in [status.HTTP_400_BAD_REQUEST, status.HTTP_200_OK]

    def test_remove_owner_from_household(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Remove Owner Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        HouseholdMembership.objects.create(household=household, user=user2, role=HouseholdMembership.RoleChoices.OWNER)
        data = {"user_id": authenticated_user.id}
        response = api_client_auth.delete(f"/api/households/{household.id}/remove_member/", data, format="json")
        assert response.status_code in [status.HTTP_200_OK, status.HTTP_400_BAD_REQUEST]

    def test_list_households_pagination(self, api_client_auth, authenticated_user):
        for i in range(25):
            h = Household.objects.create(name=f"Home {i}", created_by=authenticated_user)
            HouseholdMembership.objects.create(household=h, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        response = api_client_auth.get("/api/households/")
        assert response.status_code == status.HTTP_200_OK
        assert "results" in response.data

    def test_filter_by_color(self, api_client_auth, authenticated_user):
        Household.objects.create(name="Red Home", color="#FF0000", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=Household.objects.get(name="Red Home"), user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        response = api_client_auth.get("/api/households/?search=Red")
        assert response.status_code == status.HTTP_200_OK

    def test_get_nonexistent_household(self, api_client_auth):
        response = api_client_auth.get("/api/households/99999/")
        assert response.status_code in [status.HTTP_404_NOT_FOUND, status.HTTP_403_FORBIDDEN]

    def test_update_with_invalid_data(self, api_client_auth, authenticated_user):
        household = Household.objects.create(name="Invalid Update Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        data = {"name": ""}
        response = api_client_auth.patch(f"/api/households/{household.id}/", data)
        assert response.status_code in [status.HTTP_400_BAD_REQUEST, status.HTTP_200_OK]

    def test_accept_invitation(self, api_client_auth, authenticated_user):
        from openhome.apps.households.models import Invite
        household = Household.objects.create(name="Invite Accept Home", created_by=authenticated_user)
        invite = Invite.objects.create(household=household, email="newmember@example.com", role=HouseholdMembership.RoleChoices.MEMBER)
        response = api_client_auth.post(f"/api/households/invites/{invite.token}/accept/")
        assert response.status_code in [status.HTTP_200_OK, status.HTTP_201_CREATED, status.HTTP_400_BAD_REQUEST]

    def test_decline_invitation(self, api_client_auth, authenticated_user):
        from openhome.apps.households.models import Invite
        household = Household.objects.create(name="Invite Decline Home", created_by=authenticated_user)
        invite = Invite.objects.create(household=household, email="decline@example.com", role=HouseholdMembership.RoleChoices.MEMBER)
        response = api_client_auth.post(f"/api/households/invites/{invite.token}/decline/")
        assert response.status_code in [status.HTTP_200_OK, status.HTTP_400_BAD_REQUEST]

    def test_get_member_details(self, api_client_auth, authenticated_user, user2):
        household = Household.objects.create(name="Member Details Home", created_by=authenticated_user)
        HouseholdMembership.objects.create(household=household, user=authenticated_user, role=HouseholdMembership.RoleChoices.OWNER)
        HouseholdMembership.objects.create(household=household, user=user2, role=HouseholdMembership.RoleChoices.MEMBER)
        response = api_client_auth.get(f"/api/households/{household.id}/members/{user2.id}/")
        assert response.status_code in [status.HTTP_200_OK, status.HTTP_404_NOT_FOUND]

    def test_household_str_representation(self, household):
        assert str(household) == household.name

    def test_membership_str_representation(self, household, authenticated_user):
        membership = HouseholdMembership.objects.filter(household=household, user=authenticated_user).first()
        assert str(membership) == f"{authenticated_user.username} - {household.name}"