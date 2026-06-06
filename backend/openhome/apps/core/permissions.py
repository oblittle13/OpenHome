from rest_framework import permissions


class IsHouseholdMember(permissions.BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        household_id = request.data.get("household") if hasattr(request, "data") else None
        if not household_id:
            return True
        from openhome.apps.households.models import Household
        household = Household.objects.filter(id=household_id, memberships__user=request.user).first()
        return bool(household and household.can_edit(request.user))

    def has_object_permission(self, request, view, obj):
        household = getattr(obj, "household", None)
        if household:
            if request.method in permissions.SAFE_METHODS:
                return household.is_member(request.user)
            return household.can_edit(request.user)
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
