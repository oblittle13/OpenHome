from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import Household, HouseholdMembership

User = get_user_model()


class HouseholdMemberSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source="user.id", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.SerializerMethodField()
    avatar = serializers.ImageField(source="user.avatar", read_only=True)
    role = serializers.CharField()

    class Meta:
        model = HouseholdMembership
        fields = ["id", "user_id", "username", "email", "full_name", "avatar", "role", "joined_at"]
        read_only_fields = ["id", "joined_at"]

    def get_full_name(self, obj):
        return obj.user.full_name


class HouseholdSerializer(serializers.ModelSerializer):
    member_count = serializers.SerializerMethodField()
    current_user_role = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Household
        fields = ["id", "name", "description", "logo", "color", "created_by", "created_by_name", "member_count", "current_user_role", "created_at", "updated_at"]
        read_only_fields = ["id", "created_by", "created_at", "updated_at"]

    def get_member_count(self, obj):
        return obj.memberships.count()

    def get_current_user_role(self, obj):
        request = self.context.get("request")
        if request and request.user.is_authenticated:
            return obj.get_role(request.user)
        return None

    def get_created_by_name(self, obj):
        return obj.created_by.full_name if obj.created_by else None

    def create(self, validated_data):
        validated_data["created_by"] = self.context["request"].user
        return super().create(validated_data)


class HouseholdDetailSerializer(HouseholdSerializer):
    members = HouseholdMemberSerializer(source="memberships", many=True, read_only=True)

    class Meta(HouseholdSerializer.Meta):
        fields = HouseholdSerializer.Meta.fields + ["members"]


class InviteUserSerializer(serializers.Serializer):
    email = serializers.EmailField()
    role = serializers.ChoiceField(choices=HouseholdMembership.RoleChoices.choices, default=HouseholdMembership.RoleChoices.MEMBER)


class AcceptInviteSerializer(serializers.Serializer):
    token = serializers.CharField(required=True)