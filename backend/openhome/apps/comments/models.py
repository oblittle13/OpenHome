from django.conf import settings
from django.db import models


class Comment(models.Model):
    entity_type = models.CharField(max_length=50, db_index=True)
    entity_id = models.PositiveIntegerField(db_index=True)
    household = models.ForeignKey(
        "households.Household",
        on_delete=models.CASCADE,
        related_name="generic_comments",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="authored_comments",
    )
    parent = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="replies",
    )
    content = models.TextField()
    mentions = models.ManyToManyField(
        settings.AUTH_USER_MODEL,
        blank=True,
        related_name="comment_mentions",
    )
    is_deleted = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "comments"
        ordering = ["created_at"]
        indexes = [
            models.Index(fields=["entity_type", "entity_id"], name="comments_entity_idx"),
        ]

    def __str__(self):
        return f"Comment by {self.author} on {self.entity_type}:{self.entity_id}"
