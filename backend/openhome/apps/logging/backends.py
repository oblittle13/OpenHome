from django.contrib.auth.backends import BaseBackend
from .models import DashboardUser


class DashboardUserBackend(BaseBackend):
    def authenticate(self, request, username=None, password=None, **kwargs):
        try:
            user = DashboardUser.objects.get(username=username)
            if user.check_password(password):
                return user
        except DashboardUser.DoesNotExist:
            return None
        return None

    def get_user(self, user_id):
        try:
            return DashboardUser.objects.get(pk=user_id)
        except DashboardUser.DoesNotExist:
            return None