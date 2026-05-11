from rest_framework import serializers
from decimal import Decimal
from .models import Receipt, ReceiptLineItem, ReceiptCategoryAllocation, AllocationSummary, ReceiptComment, ReceiptImage


class ReceiptCommentSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_avatar = serializers.SerializerMethodField()

    class Meta:
        model = ReceiptComment
        fields = ["id", "receipt", "author", "author_name", "author_avatar", "content", "created_at", "updated_at"]
        read_only_fields = ["id", "author", "created_at", "updated_at"]

    def get_author_name(self, obj):
        return obj.author.full_name if obj.author else None

    def get_author_avatar(self, obj):
        return obj.author.avatar if obj.author else None


class ReceiptCommentCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReceiptComment
        fields = ["id", "receipt", "content"]
        read_only_fields = ["id"]

    def create(self, validated_data):
        validated_data["author"] = self.context["request"].user
        return super().create(validated_data)


class ReceiptImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReceiptImage
        fields = ["id", "receipt", "image", "status", "ocr_text", "ocr_confidence", "error_message", "created_at", "processed_at"]
        read_only_fields = ["id", "status", "ocr_text", "ocr_confidence", "error_message", "created_at", "processed_at"]


class BatchCategoryAssignSerializer(serializers.Serializer):
    line_item_ids = serializers.ListField(child=serializers.IntegerField(), min_length=1)
    category_id = serializers.IntegerField(allow_null=True)


class ReceiptLineItemSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True, allow_null=True)
    category_color = serializers.CharField(source="category.color", read_only=True, allow_null=True)

    class Meta:
        model = ReceiptLineItem
        fields = ["id", "receipt", "category", "category_name", "category_color", "name", "quantity", "unit_price", "total_price", "notes", "created_at", "updated_at"]
        read_only_fields = ["id", "total_price", "created_at", "updated_at"]


class CategoryBreakdownSerializer(serializers.Serializer):
    category_id = serializers.IntegerField(allow_null=True, required=False)
    category_name = serializers.CharField(allow_null=True, required=False)
    category_color = serializers.CharField(allow_null=True, required=False)
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=True)


class ReceiptSerializer(serializers.ModelSerializer):
    line_items = ReceiptLineItemSerializer(many=True, read_only=True)
    category_breakdown = serializers.SerializerMethodField()
    paid_by_name = serializers.SerializerMethodField()
    household_name = serializers.CharField(source="household.name", read_only=True)
    line_items_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    allocation_balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    allocated_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Receipt
        fields = ["id", "household", "household_name", "merchant", "purchase_date", "total_amount", "tax_amount", "tip_amount", "notes", "paid_by", "paid_by_name", "line_items", "category_breakdown", "line_items_total", "balance", "allocation_balance", "allocated_total", "is_deleted", "created_at", "updated_at"]
        read_only_fields = ["id", "is_deleted", "created_at", "updated_at"]

    def get_paid_by_name(self, obj):
        return obj.paid_by.full_name if obj.paid_by else None

    def get_category_breakdown(self, obj):
        breakdown = obj.category_breakdown
        return [
            {
                "category_id": item["category_id"],
                "category_name": item["category_name"],
                "category_color": item["category_color"],
                "amount": item["amount"],
            }
            for item in breakdown
        ]

    def validate(self, attrs):
        total = attrs.get("total_amount", Decimal("0.00"))
        tax = attrs.get("tax_amount", Decimal("0.00"))
        tip = attrs.get("tip_amount", Decimal("0.00"))
        if total < 0 or tax < 0 or tip < 0:
            raise serializers.ValidationError("Amounts cannot be negative")
        return attrs


class ReceiptCreateSerializer(ReceiptSerializer):
    line_items_data = ReceiptLineItemSerializer(many=True, required=False)

    class Meta(ReceiptSerializer.Meta):
        fields = ReceiptSerializer.Meta.fields + ["line_items_data"]

    def create(self, validated_data):
        line_items_data = validated_data.pop("line_items_data", [])
        validated_data["created_by"] = self.context["request"].user
        receipt = Receipt.objects.create(**validated_data)

        for item_data in line_items_data:
            ReceiptLineItem.objects.create(receipt=receipt, **item_data)

        return receipt

    def update(self, instance, validated_data):
        line_items_data = validated_data.pop("line_items_data", None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if line_items_data is not None:
            instance.line_items.all().delete()
            for item_data in line_items_data:
                ReceiptLineItem.objects.create(receipt=instance, **item_data)

        return instance


class ReceiptListSerializer(serializers.ModelSerializer):
    paid_by_name = serializers.SerializerMethodField()
    line_items_count = serializers.SerializerMethodField()
    allocated_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    allocation_balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Receipt
        fields = ["id", "household", "merchant", "purchase_date", "total_amount", "tax_amount", "tip_amount", "paid_by", "paid_by_name", "line_items_count", "allocated_total", "allocation_balance", "is_deleted", "created_at"]

    def get_paid_by_name(self, obj):
        return obj.paid_by.full_name if obj.paid_by else None

    def get_line_items_count(self, obj):
        return obj.line_items.count()