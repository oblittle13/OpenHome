import pytest
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import get_user_model

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    user = User.objects.create_user(username="testuser", email="test@example.com", password="testpass123")
    return user


@pytest.fixture
def user2(db):
    user = User.objects.create_user(username="testuser2", email="test2@example.com", password="testpass123")
    return user


@pytest.fixture
def auth_client(api_client, user):
    api_client.force_authenticate(user=user)
    return api_client


@pytest.fixture
def jwt_tokens(user):
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


@pytest.fixture
def authenticated_user(db):
    user = User.objects.create_user(username="authuser", email="auth@example.com", password="password123", first_name="Auth", last_name="User")
    return user


@pytest.fixture
def api_client_auth(api_client, authenticated_user):
    api_client.force_authenticate(user=authenticated_user)
    return api_client