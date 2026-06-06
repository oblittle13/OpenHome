from rest_framework import viewsets, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied
from django.db.models import Prefetch

from .models import Comment
from .serializers import CommentSerializer, CommentCreateSerializer, CommentEditSerializer
from openhome.apps.core.permissions import IsHouseholdMember


class CommentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsHouseholdMember]
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        entity_type = self.request.query_params.get("entity_type")
        entity_id = self.request.query_params.get("entity_id")

        reply_qs = (
            Comment.objects.filter(is_deleted=False)
            .select_related("author")
            .prefetch_related("mentions")
        )

        qs = (
            Comment.objects.filter(
                household__memberships__user=self.request.user,
                is_deleted=False,
                parent__isnull=True,
            )
            .select_related("author")
            .prefetch_related(
                Prefetch("replies", queryset=reply_qs),
                "mentions",
            )
        )

        if entity_type:
            qs = qs.filter(entity_type=entity_type)
        if entity_id:
            qs = qs.filter(entity_id=entity_id)

        return qs.order_by("created_at")

    def get_serializer_class(self):
        if self.action == "create":
            return CommentCreateSerializer
        if self.action == "partial_update":
            return CommentEditSerializer
        return CommentSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        # Return full representation so frontend gets id, author_name, replies, etc.
        full = CommentSerializer(serializer.instance, context=self.get_serializer_context())
        return Response(full.data, status=status.HTTP_201_CREATED)

    def perform_create(self, serializer):
        comment = serializer.save()
        try:
            self._notify_new_comment(comment)
        except Exception:
            pass  # notifications are non-critical

    def perform_destroy(self, instance):
        if instance.author != self.request.user:
            raise PermissionDenied("You can only delete your own comments.")
        instance.is_deleted = True
        instance.save()

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.author != request.user:
            raise PermissionDenied("You can only edit your own comments.")
        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        full = CommentSerializer(updated, context=self.get_serializer_context())
        return Response(full.data)

    def _notify_new_comment(self, comment):
        from openhome.apps.notifications.models import Notification

        # Notify @mentioned users
        for user in comment.mentions.all():
            if user != comment.author:
                Notification.objects.create(
                    household=comment.household,
                    recipient=user,
                    sender=comment.author,
                    notification_type=Notification.TypeChoices.COMMENT_MENTION,
                    title=f"{comment.author.full_name} mentioned you",
                    message=comment.content[:200],
                    link=f"/{comment.entity_type}s/{comment.entity_id}",
                    metadata={
                        "comment_id": comment.id,
                        "entity_type": comment.entity_type,
                        "entity_id": comment.entity_id,
                    },
                )

        # Notify parent author if this is a reply
        if comment.parent and comment.parent.author != comment.author:
            Notification.objects.create(
                household=comment.household,
                recipient=comment.parent.author,
                sender=comment.author,
                notification_type=Notification.TypeChoices.COMMENT_REPLY,
                title=f"{comment.author.full_name} replied to your comment",
                message=comment.content[:200],
                link=f"/{comment.entity_type}s/{comment.entity_id}",
                metadata={
                    "comment_id": comment.id,
                    "parent_id": comment.parent.id,
                },
            )
        elif not comment.parent:
            # New top-level comment — notify all household members except author
            # Use memberships (related_name on HouseholdMembership.household FK)
            for membership in comment.household.memberships.exclude(user=comment.author):
                Notification.objects.create(
                    household=comment.household,
                    recipient=membership.user,
                    sender=comment.author,
                    notification_type=Notification.TypeChoices.GENERAL,
                    title=f"New comment by {comment.author.full_name}",
                    message=comment.content[:200],
                    link=f"/{comment.entity_type}s/{comment.entity_id}",
                    metadata={
                        "comment_id": comment.id,
                        "entity_type": comment.entity_type,
                    },
                )
