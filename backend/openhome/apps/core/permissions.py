from rest_framework import permissions


class IsHouseholdMember(permissions.BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in permissions.SAFE_METHODS and request.user.is_authenticated:
            return True
        return request.user and request.user.is_authenticated

    def has_object_permission(self, request, view, obj):
        if hasattr(obj, "household"):
            return obj.household.is_member(request.user)
        if hasattr(obj, "household_id"):
            from openhome.apps.households.models import Household
            return Household.objects.filter(id=obj.household_id, members=request.user).exists()
        return False


class IsHouseholdOwner(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if hasattr(obj, "household"):
            return obj.household.is_owner(request.user)
        return False


class IsHouseholdAdminOrOwner(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if hasattr(obj, "household"):
            return obj.household.is_admin_or_owner(request.user)
        return False


class ReadOnlyOrWrite(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return request.user and request.user.is_authenticated