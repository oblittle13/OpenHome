import re
from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import Comment

User = get_user_model()


class MentionedUserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "full_name"]

    def get_full_name(self, obj):
        return obj.full_name


def _initials(user) -> str:
    first = (user.first_name or "")[:1]
    last = (user.last_name or "")[:1]
    return (first + last).upper() or user.username[:2].upper()


class ReplySerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_initials = serializers.SerializerMethodField()
    mentioned_users = MentionedUserSerializer(source="mentions", many=True, read_only=True)

    class Meta:
        model = Comment
        fields = [
            "id", "entity_type", "entity_id", "household",
            "author", "author_name", "author_initials",
            "parent", "content", "mentioned_users",
            "created_at", "updated_at",
        ]
        read_only_fields = ["id", "author", "created_at", "updated_at"]

    def get_author_name(self, obj):
        return obj.author.full_name if obj.author else "Unknown"

    def get_author_initials(self, obj):
        return _initials(obj.author) if obj.author else "?"


class CommentSerializer(ReplySerializer):
    replies = ReplySerializer(many=True, read_only=True)
    reply_count = serializers.SerializerMethodField()

    class Meta(ReplySerializer.Meta):
        fields = ReplySerializer.Meta.fields + ["replies", "reply_count"]

    def get_reply_count(self, obj):
        return obj.replies.count()


class CommentCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Comment
        fields = ["entity_type", "entity_id", "household", "content", "parent"]

    def validate_parent(self, parent):
        if parent and parent.parent is not None:
            raise serializers.ValidationError("Cannot reply to a reply.")
        if parent and parent.is_deleted:
            raise serializers.ValidationError("Cannot reply to a deleted comment.")
        return parent

    def create(self, validated_data):
        validated_data["author"] = self.context["request"].user
        comment = super().create(validated_data)
        self._process_mentions(comment)
        return comment

    def _process_mentions(self, comment):
        usernames = re.findall(r"@(\w+)", comment.content)
        if not usernames:
            return
        mentioned = User.objects.filter(
            username__in=usernames,
            household_memberships__household=comment.household,
        ).distinct()
        comment.mentions.set(mentioned)


class CommentEditSerializer(serializers.ModelSerializer):
    class Meta:
        model = Comment
        fields = ["content"]

    def update(self, instance, validated_data):
        instance.content = validated_data["content"]
        instance.save()
        self._process_mentions(instance)
        return instance

    def _process_mentions(self, comment):
        import re
        usernames = re.findall(r"@(\w+)", comment.content)
        mentioned = User.objects.filter(
            username__in=usernames,
            household_memberships__household=comment.household,
        ).distinct() if usernames else User.objects.none()
        comment.mentions.set(mentioned)
