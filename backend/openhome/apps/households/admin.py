from django.contrib import admin
from .models import Household, HouseholdMembership, HouseholdInvite


@admin.register(Household)
class HouseholdAdmin(admin.ModelAdmin):
    list_display = ["name", "created_by", "member_count", "created_at"]
    search_fields = ["name", "description"]
    list_filter = ["created_at"]

    def member_count(self, obj):
        return obj.memberships.count()
    member_count.short_description = "Members"


@admin.register(HouseholdMembership)
class HouseholdMembershipAdmin(admin.ModelAdmin):
    list_display = ["user", "household", "role", "joined_at"]
    list_filter = ["role", "household"]


@admin.register(HouseholdInvite)
class HouseholdInviteAdmin(admin.ModelAdmin):
    list_display = ["household", "email", "role", "invited_by", "is_used", "expires_at"]
    list_filter = ["is_used", "household"]