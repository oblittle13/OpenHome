from django.conf import settings
from django.db import models
from django.utils import timezone
import secrets


class Household(models.Model):
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    logo = models.ImageField(upload_to="household_logos/", blank=True, null=True)
    color = models.CharField(max_length=7, default="#6366F1")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="created_households")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "households"
        verbose_name = "household"
        verbose_name_plural = "households"

    def __str__(self):
        return self.name

    def is_member(self, user):
        if not user or not user.is_authenticated:
            return False
        return self.memberships.filter(user=user).exists()

    def is_owner(self, user):
        if not user or not user.is_authenticated:
            return False
        return self.memberships.filter(user=user, role=HouseholdMembership.RoleChoices.OWNER).exists()

    def is_admin_or_owner(self, user):
        if not user or not user.is_authenticated:
            return False
        return self.memberships.filter(user=user, role__in=[HouseholdMembership.RoleChoices.OWNER, HouseholdMembership.RoleChoices.ADMIN]).exists()

    def get_role(self, user):
        membership = self.memberships.filter(user=user).first()
        return membership.role if membership else None

    def can_edit(self, user):
        role = self.get_role(user)
        return role in [HouseholdMembership.RoleChoices.OWNER, HouseholdMembership.RoleChoices.ADMIN, HouseholdMembership.RoleChoices.MEMBER]

    def can_delete(self, user):
        return self.is_owner(user)


class HouseholdMembership(models.Model):
    class RoleChoices(models.TextChoices):
        OWNER = "owner", "Owner"
        ADMIN = "admin", "Admin"
        MEMBER = "member", "Member"
        VIEWER = "viewer", "Viewer"

    household = models.ForeignKey(Household, on_delete=models.CASCADE, related_name="memberships")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="household_memberships")
    role = models.CharField(max_length=20, choices=RoleChoices.choices, default=RoleChoices.MEMBER)
    joined_at = models.DateTimeField(auto_now_add=True)
    invited_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="sent_invitations")

    class Meta:
        db_table = "household_memberships"
        unique_together = ["household", "user"]
        verbose_name = "household membership"
        verbose_name_plural = "household memberships"

    def __str__(self):
        return f"{self.user.username} - {self.household.name}"


class HouseholdInviteManager(models.Manager):
    def create(self, **kwargs):
        kwargs.setdefault("token", secrets.token_urlsafe(48))
        household = kwargs.get("household")
        if "invited_by" not in kwargs and household:
            kwargs["invited_by"] = household.created_by
        kwargs.setdefault("expires_at", timezone.now() + timezone.timedelta(days=7))
        return super().create(**kwargs)


class HouseholdInvite(models.Model):
    household = models.ForeignKey(Household, on_delete=models.CASCADE, related_name="invites")
    email = models.EmailField()
    role = models.CharField(max_length=20, choices=HouseholdMembership.RoleChoices.choices, default=HouseholdMembership.RoleChoices.MEMBER)
    token = models.CharField(max_length=64, unique=True)
    invited_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="household_invites")
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    accepted_at = models.DateTimeField(null=True, blank=True)
    is_used = models.BooleanField(default=False)
    objects = HouseholdInviteManager()

    class Meta:
        db_table = "household_invites"
        verbose_name = "household invite"
        verbose_name_plural = "household invites"


Invite = HouseholdInvite
