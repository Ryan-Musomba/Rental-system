from rest_framework import serializers
from .models import Property, Tenant, Payment, PropertyImage
from users.models import CustomUser
from cloudinary.uploader import upload

class PropertyImageSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()

    class Meta:
        model = PropertyImage
        fields = ['id', 'image', 'uploaded_at']

    def get_image(self, obj):
        if obj.image:
            url = obj.image.url
            if url.startswith('http://'):
                url = url.replace('http://', 'https://')
            return url
        return None

class PropertySerializer(serializers.ModelSerializer):
    images = PropertyImageSerializer(many=True, read_only=True)
    image_files = serializers.ListField(
        child=serializers.ImageField(max_length=None, use_url=True),
        write_only=True,
        required=False,
        max_length=4,
        allow_empty=True
    )

    class Meta:
        model = Property
        fields = [
            'id', 'title', 'description', 'address', 'rent_amount', 'number_of_units',
            'water_price', 'trash_price', 'electricity_price', 'other_fees', 'rules',
            'is_available', 'created_at', 'updated_at', 'images', 'image_files'
        ]

    def validate_other_fees(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("other_fees must be a valid JSON object")
        for key, val in value.items():
            if not isinstance(val, (int, float)) or val < 0:
                raise serializers.ValidationError(f"Invalid value for {key} in other_fees")
        return value

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        ret['rent_amount'] = float(instance.rent_amount)
        ret['water_price'] = float(instance.water_price)
        ret['trash_price'] = float(instance.trash_price)
        ret['electricity_price'] = float(instance.electricity_price)
        return ret

    def create(self, validated_data):
        image_files = validated_data.pop('image_files', [])
        # Get the authenticated user from the request context
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            raise serializers.ValidationError("Authenticated user is required to create a property")
        # Create the property with the landlord set to the authenticated user
        property = Property.objects.create(
            landlord=request.user,
            **validated_data
        )
        for image_file in image_files:
            upload_result = upload(image_file)
            PropertyImage.objects.create(
                property=property,
                image=upload_result['public_id']
            )
        return property

    def update(self, instance, validated_data):
        image_files = validated_data.pop('image_files', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if image_files is not None:
            instance.images.all().delete()
            for image_file in image_files:
                upload_result = upload(image_file)
                PropertyImage.objects.create(
                    property=instance,
                    image=upload_result['public_id']
                )
        return instance

class TenantSerializer(serializers.ModelSerializer):
    user = serializers.SlugRelatedField(slug_field='email', queryset=CustomUser.objects.all())
    property = serializers.PrimaryKeyRelatedField(queryset=Property.objects.all())
    property_title = serializers.CharField(source='property.title', read_only=True)

    class Meta:
        model = Tenant
        fields = ['id', 'user', 'property', 'property_title', 'lease_start', 'lease_end', 'created_at']

class PaymentSerializer(serializers.ModelSerializer):
    tenant = serializers.PrimaryKeyRelatedField(queryset=Tenant.objects.all())
    property = serializers.PrimaryKeyRelatedField(queryset=Property.objects.all())
    tenant_name = serializers.CharField(source='tenant.user.name', read_only=True)
    property_title = serializers.CharField(source='property.title', read_only=True)

    class Meta:
        model = Payment
        fields = [
            'id', 'tenant', 'tenant_name', 'property', 'property_title',
            'amount', 'payment_type', 'due_date', 'paid_date', 'is_paid',
            'created_at', 'payment_period'
        ]

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        ret['amount'] = float(instance.amount)
        return ret