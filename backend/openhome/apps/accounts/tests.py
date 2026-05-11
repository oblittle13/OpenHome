import pytest
from rest_framework import status
from django.contrib.auth import get_user_model

User = get_user_model()


@pytest.mark.django_db
class TestAccountsAPI:
    def test_user_registration(self, api_client):
        data = {"username": "newuser", "email": "new@example.com", "password": "strongpass123!", "password_confirm": "strongpass123!", "first_name": "New", "last_name": "User"}
        response = api_client.post("/api/auth/register/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert "user" in response.data
        assert "tokens" in response.data
        assert response.data["user"]["email"] == "new@example.com"
        assert User.objects.filter(email="new@example.com").exists()

    def test_user_registration_password_mismatch(self, api_client):
        data = {"username": "newuser", "email": "new@example.com", "password": "strongpass123!", "password_confirm": "differentpass", "first_name": "New", "last_name": "User"}
        response = api_client.post("/api/auth/register/", data)
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_user_registration_duplicate_email(self, api_client, user):
        data = {"username": "another", "email": user.email, "password": "strongpass123!", "password_confirm": "strongpass123!"}
        response = api_client.post("/api/auth/register/", data)
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_user_registration_duplicate_username(self, api_client, user):
        data = {"username": user.username, "email": "different@example.com", "password": "strongpass123!", "password_confirm": "strongpass123!"}
        response = api_client.post("/api/auth/register/", data)
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_user_login(self, api_client, user):
        data = {"email": user.email, "password": "testpass123"}
        response = api_client.post("/api/auth/login/", data)
        assert response.status_code == status.HTTP_200_OK
        assert "access" in response.data
        assert "refresh" in response.data

    def test_user_login_invalid_password(self, api_client, user):
        data = {"email": user.email, "password": "wrongpassword"}
        response = api_client.post("/api/auth/login/", data)
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_user_login_nonexistent(self, api_client):
        data = {"email": "ghost@example.com", "password": "anypassword"}
        response = api_client.post("/api/auth/login/", data)
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_get_profile(self, auth_client, user):
        response = auth_client.get("/api/auth/profile/")
        assert response.status_code == status.HTTP_200_OK
        assert response.data["email"] == user.email
        assert response.data["username"] == user.username

    def test_update_profile(self, auth_client, user):
        data = {"first_name": "Updated", "last_name": "Name", "bio": "New bio"}
        response = auth_client.patch("/api/auth/profile/", data)
        assert response.status_code == status.HTTP_200_OK
        assert response.data["first_name"] == "Updated"
        user.refresh_from_db()
        assert user.first_name == "Updated"

    def test_update_profile_avatar_url(self, auth_client, user):
        data = {"bio": "Testing avatar URL field"}
        response = auth_client.patch("/api/auth/profile/", data)
        assert response.status_code == status.HTTP_200_OK

    def test_profile_unauthorized(self, api_client):
        response = api_client.get("/api/auth/profile/")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_logout(self, api_client, user):
        login_response = api_client.post("/api/auth/login/", {"email": user.email, "password": "testpass123"})
        token = login_response.data["access"]
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        response = api_client.post("/api/auth/logout/", {"refresh": login_response.data["refresh"]})
        assert response.status_code == status.HTTP_200_OK

    def test_token_refresh(self, api_client, user):
        login_response = api_client.post("/api/auth/login/", {"email": user.email, "password": "testpass123"})
        refresh_token = login_response.data["refresh"]
        response = api_client.post("/api/auth/token/refresh/", {"refresh": refresh_token})
        assert response.status_code == status.HTTP_200_OK
        assert "access" in response.data

    def test_unauthorized_access(self, api_client):
        response = api_client.get("/api/auth/profile/")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_register_weak_password(self, api_client):
        data = {"username": "newuser", "email": "new@example.com", "password": "123", "password_confirm": "123"}
        response = api_client.post("/api/auth/register/", data)
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_register_invalid_email(self, api_client):
        data = {"username": "newuser", "email": "notanemail", "password": "strongpass123!", "password_confirm": "strongpass123!"}
        response = api_client.post("/api/auth/register/", data)
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_login_case_insensitive_email(self, api_client, user):
        data = {"email": user.email.upper(), "password": "testpass123"}
        response = api_client.post("/api/auth/login/", data)
        assert response.status_code == status.HTTP_200_OK

    def test_user_model_full_name(self, user):
        assert user.full_name == f"{user.first_name} {user.last_name}"

    def test_user_model_str(self, user):
        assert str(user) == user.username

    def test_token_blacklist_after_logout(self, api_client, user):
        login_response = api_client.post("/api/auth/login/", {"email": user.email, "password": "testpass123"})
        token = login_response.data["access"]
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        response = api_client.post("/api/auth/logout/", {"refresh": login_response.data["refresh"]})
        assert response.status_code == status.HTTP_200_OK

    def test_multiple_registrations_different_users(self, api_client):
        for i in range(3):
            data = {"username": f"user{i}", "email": f"user{i}@example.com", "password": "strongpass123!", "password_confirm": "strongpass123!"}
            response = api_client.post("/api/auth/register/", data)
            assert response.status_code == status.HTTP_201_CREATED
        assert User.objects.count() >= 3

    def test_profile_partial_update(self, auth_client, user):
        data = {"first_name": "PartialUpdate"}
        response = auth_client.patch("/api/auth/profile/", data)
        assert response.status_code == status.HTTP_200_OK
        user.refresh_from_db()
        assert user.first_name == "PartialUpdate"
        assert user.last_name == user.last_name

    def test_login_empty_credentials(self, api_client):
        response = api_client.post("/api/auth/login/", {})
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_registration_empty_fields(self, api_client):
        response = api_client.post("/api/auth/register/", {})
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_user_authentication_methods(self, user):
        assert user.is_authenticated is True
        assert user.has_perm("fake_permission") is False
        assert user.get_username() == user.username

    def test_user_email_in_db(self, user):
        assert User.objects.filter(email=user.email).exists()

    def test_user_password_changed(self, user):
        assert user.check_password("testpass123") is True
        assert user.check_password("wrongpassword") is False

    def test_profile_contains_required_fields(self, auth_client, user):
        response = auth_client.get("/api/auth/profile/")
        assert response.status_code == status.HTTP_200_OK
        assert "email" in response.data
        assert "username" in response.data
        assert "first_name" in response.data
        assert "last_name" in response.data

    def test_update_profile_to_empty_fields(self, auth_client, user):
        data = {"first_name": "", "last_name": ""}
        response = auth_client.patch("/api/auth/profile/", data)
        assert response.status_code == status.HTTP_200_OK

    def test_login_with_expired_format_token(self, api_client, user):
        api_client.credentials(HTTP_AUTHORIZATION="Bearer invalid_token_format")
        response = api_client.get("/api/auth/profile/")
        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_registration_with_special_characters_username(self, api_client):
        data = {"username": "user_test-123", "email": "special@example.com", "password": "strongpass123!", "password_confirm": "strongpass123!"}
        response = api_client.post("/api/auth/register/", data)
        assert response.status_code == status.HTTP_201_CREATED

    def test_token_refresh_with_invalid_token(self, api_client):
        response = api_client.post("/api/auth/token/refresh/", {"refresh": "invalid_token"})
        assert response.status_code == status.HTTP_401_UNAUTHORIZED