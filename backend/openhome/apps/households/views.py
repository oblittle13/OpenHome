from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from django.utils import timezone
import secrets

from .models import Household, HouseholdMembership, HouseholdInvite
from .serializers import HouseholdSerializer, HouseholdDetailSerializer, HouseholdMemberSerializer, InviteUserSerializer, AcceptInviteSerializer


class HouseholdViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = HouseholdSerializer
    filterset_fields = ["name"]
    search_fields = ["name", "description"]
    ordering_fields = ["name", "created_at"]
    ordering = ["-created_at"]

    def get_queryset(self):
        return Household.objects.filter(memberships__user=self.request.user).distinct()

    def get_serializer_class(self):
        if self.action == "retrieve":
            return HouseholdDetailSerializer
        return HouseholdSerializer

    def perform_create(self, serializer):
        household = serializer.save()
        HouseholdMembership.objects.create(household=household, user=self.request.user, role=HouseholdMembership.RoleChoices.OWNER)

    def update(self, request, *args, **kwargs):
        household = self.get_object()
        if not household.is_admin_or_owner(request.user):
            return Response({"error": "Only admins and owners can update the household"}, status=status.HTTP_403_FORBIDDEN)
        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        kwargs["partial"] = True
        return self.update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        household = self.get_object()
        if not household.is_owner(request.user):
            return Response({"error": "Only the owner can delete the household"}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=["get"])
    def members(self, request, pk=None):
        household = self.get_object()
        members = household.memberships.all()
        serializer = HouseholdMemberSerializer(members, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def invite(self, request, pk=None):
        household = self.get_object()
        if not household.is_admin_or_owner(request.user):
            return Response({"error": "Only admins and owners can invite members"}, status=status.HTTP_403_FORBIDDEN)

        serializer = InviteUserSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data["email"]
        role = serializer.validated_data["role"]

        if household.memberships.filter(user__email=email).exists():
            return Response({"error": "User is already a member"}, status=status.HTTP_400_BAD_REQUEST)

        existing_invite = HouseholdInvite.objects.filter(household=household, email=email, is_used=False, expires_at__gt=timezone.now()).first()
        if existing_invite:
            return Response({"token": existing_invite.token}, status=status.HTTP_200_OK)

        token = secrets.token_urlsafe(48)
        invite = HouseholdInvite.objects.create(
            household=household, email=email, role=role, token=token, invited_by=request.user, expires_at=timezone.now() + timezone.timedelta(days=7)
        )
        return Response({"token": token, "invite_id": invite.id}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def accept_invite(self, request, pk=None):
        household = self.get_object()
        serializer = AcceptInviteSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        try:
            invite = HouseholdInvite.objects.get(token=serializer.validated_data["token"], household=household, is_used=False)
        except HouseholdInvite.DoesNotExist:
            return Response({"error": "Invalid or expired invite"}, status=status.HTTP_404_NOT_FOUND)

        if invite.email != request.user.email:
            return Response({"error": "This invite is for a different email address"}, status=status.HTTP_403_FORBIDDEN)

        if invite.expires_at < timezone.now():
            return Response({"error": "This invite has expired"}, status=status.HTTP_400_BAD_REQUEST)

        if household.memberships.filter(user=request.user).exists():
            return Response({"error": "You are already a member of this household"}, status=status.HTTP_400_BAD_REQUEST)

        HouseholdMembership.objects.create(household=household, user=request.user, role=invite.role, invited_by=invite.invited_by)
        invite.is_used = True
        invite.accepted_at = timezone.now()
        invite.save()

        return Response({"message": "Successfully joined household"}, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def join(self, request, pk=None):
        household = self.get_object()
        if household.memberships.filter(user=request.user).exists():
            return Response({"error": "Already a member"}, status=status.HTTP_400_BAD_REQUEST)

        if not household.invites.filter(email=request.user.email, is_used=False, expires_at__gt=timezone.now()).exists():
            return Response({"error": "No valid invite found for your email"}, status=status.HTTP_403_FORBIDDEN)

        invite = household.invites.filter(email=request.user.email, is_used=False, expires_at__gt=timezone.now()).first()
        HouseholdMembership.objects.create(household=household, user=request.user, role=invite.role, invited_by=invite.invited_by)
        invite.is_used = True
        invite.accepted_at = timezone.now()
        invite.save()
        return Response({"message": "Successfully joined household"}, status=status.HTTP_200_OK)

    @action(detail=True, methods=["delete"])
    def leave(self, request, pk=None):
        household = self.get_object()
        if household.is_owner(request.user):
            return Response({"error": "Owners cannot leave. Transfer ownership or delete the household."}, status=status.HTTP_400_BAD_REQUEST)

        membership = household.memberships.filter(user=request.user).first()
        if not membership:
            return Response({"error": "Not a member"}, status=status.HTTP_400_BAD_REQUEST)

        membership.delete()
        return Response({"message": "Left household"}, status=status.HTTP_200_OK)

    @action(detail=True, methods=["patch"])
    def update_member_role(self, request, pk=None):
        household = self.get_object()
        if not household.is_admin_or_owner(request.user):
            return Response({"error": "Permission denied"}, status=status.HTTP_403_FORBIDDEN)

        user_id = request.data.get("user_id")
        new_role = request.data.get("role")

        if not user_id or not new_role:
            return Response({"error": "user_id and role are required"}, status=status.HTTP_400_BAD_REQUEST)

        if not any(r.value == new_role for r in HouseholdMembership.RoleChoices):
            return Response({"error": "Invalid role"}, status=status.HTTP_400_BAD_REQUEST)

        target_membership = household.memberships.filter(user_id=user_id).first()
        if not target_membership:
            return Response({"error": "Member not found"}, status=status.HTTP_404_NOT_FOUND)

        if target_membership.user == request.user:
            return Response({"error": "Cannot change your own role"}, status=status.HTTP_400_BAD_REQUEST)

        if target_membership.role == HouseholdMembership.RoleChoices.OWNER:
            return Response({"error": "Cannot change owner's role"}, status=status.HTTP_400_BAD_REQUEST)

        if household.get_role(request.user) == HouseholdMembership.RoleChoices.ADMIN:
            if new_role == HouseholdMembership.RoleChoices.OWNER:
                return Response({"error": "Only the owner can transfer ownership"}, status=status.HTTP_403_FORBIDDEN)

        target_membership.role = new_role
        target_membership.save()
        return Response({"message": "Role updated"}, status=status.HTTP_200_OK)

    @action(detail=True, methods=["delete"])
    def remove_member(self, request, pk=None):
        household = self.get_object()
        if not household.is_admin_or_owner(request.user):
            return Response({"error": "Permission denied"}, status=status.HTTP_403_FORBIDDEN)

        user_id = request.data.get("user_id") or request.query_params.get("user_id")
        if not user_id:
            return Response({"error": "user_id is required"}, status=status.HTTP_400_BAD_REQUEST)

        target_membership = household.memberships.filter(user_id=user_id).first()
        if not target_membership:
            return Response({"error": "Member not found"}, status=status.HTTP_404_NOT_FOUND)

        if target_membership.role == HouseholdMembership.RoleChoices.OWNER:
            return Response({"error": "Cannot remove the owner"}, status=status.HTTP_400_BAD_REQUEST)

        if target_membership.user == request.user:
            return Response({"error": "Use leave action to remove yourself"}, status=status.HTTP_400_BAD_REQUEST)

        target_membership.delete()
        return Response({"message": "Member removed"}, status=status.HTTP_200_OK)


class InviteViewSet(viewsets.GenericViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = AcceptInviteSerializer

    @action(detail=False, methods=["get"])
    def pending(self, request):
        invites = HouseholdInvite.objects.filter(email=request.user.email, is_used=False, expires_at__gt=timezone.now())
        data = [{"household": i.household.name, "household_id": i.household.id, "role": i.role, "token": i.token, "expires_at": i.expires_at, "created_at": i.created_at} for i in invites]
        return Response(data)

    @action(detail=False, methods=["post"])
    def accept(self, request):
        token = request.data.get("token")
        if not token:
            return Response({"error": "token is required"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            invite = HouseholdInvite.objects.get(token=token, is_used=False)
        except HouseholdInvite.DoesNotExist:
            return Response({"error": "Invalid or expired invite"}, status=status.HTTP_404_NOT_FOUND)

        if invite.email != request.user.email:
            return Response({"error": "This invite is for a different email address"}, status=status.HTTP_403_FORBIDDEN)

        if invite.expires_at < timezone.now():
            return Response({"error": "This invite has expired"}, status=status.HTTP_400_BAD_REQUEST)

        if invite.household.memberships.filter(user=request.user).exists():
            return Response({"error": "Already a member"}, status=status.HTTP_400_BAD_REQUEST)

        HouseholdMembership.objects.create(household=invite.household, user=request.user, role=invite.role, invited_by=invite.invited_by)
        invite.is_used = True
        invite.accepted_at = timezone.now()
        invite.save()
        return Response({"message": "Successfully joined household"}, status=status.HTTP_200_OK)


class InviteAcceptView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, token):
        invite = HouseholdInvite.objects.filter(token=token, is_used=False).first()
        if not invite or invite.expires_at < timezone.now():
            return Response({"error": "Invalid or expired invite"}, status=status.HTTP_400_BAD_REQUEST)
        if invite.email.lower() != request.user.email.lower():
            return Response({"error": "This invite is for a different email address"}, status=status.HTTP_400_BAD_REQUEST)
        if invite.household.memberships.filter(user=request.user).exists():
            return Response({"error": "Already a member"}, status=status.HTTP_400_BAD_REQUEST)
        HouseholdMembership.objects.create(household=invite.household, user=request.user, role=invite.role, invited_by=invite.invited_by)
        invite.is_used = True
        invite.accepted_at = timezone.now()
        invite.save(update_fields=["is_used", "accepted_at"])
        return Response({"message": "Successfully joined household"}, status=status.HTTP_200_OK)


class InviteDeclineView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, token):
        invite = HouseholdInvite.objects.filter(token=token, is_used=False).first()
        if not invite or invite.expires_at < timezone.now():
            return Response({"error": "Invalid or expired invite"}, status=status.HTTP_400_BAD_REQUEST)
        if invite.email.lower() != request.user.email.lower():
            return Response({"error": "This invite is for a different email address"}, status=status.HTTP_400_BAD_REQUEST)
        invite.is_used = True
        invite.save(update_fields=["is_used"])
        return Response({"message": "Invitation declined"}, status=status.HTTP_200_OK)
