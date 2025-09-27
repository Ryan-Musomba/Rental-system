from rest_framework import serializers
from users.models import CustomUser
from landlord.models import Property, Tenant
from django.core.validators import RegexValidator
from django.utils import timezone
import logging

logger = logging.getLogger(__name__)

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = CustomUser
        fields = ['email', 'name', 'phone', 'password', 'role']
        extra_kwargs = {
            'role': {'required': True}
        }

    def validate_phone(self, value):
        if value:
            validator = RegexValidator(
                regex=r'^\+?1?\d{9,15}$',
                message="Phone number must be between 9 and 15 digits."
            )
            validator(value)
        return value

    def create(self, validated_data):
        user = CustomUser.objects.create_user(
            email=validated_data['email'],
            name=validated_data['name'],
            phone=validated_data.get('phone'),
            password=validated_data['password'],
            role=validated_data['role']
        )
        return user

class AddTenantSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    property_id = serializers.PrimaryKeyRelatedField(
        queryset=Property.objects.all(), source='property', write_only=True, required=False
    )
    property_title = serializers.CharField(write_only=True, required=False)
    lease_start = serializers.DateField(write_only=True, input_formats=['%Y-%m-%d', '%m/%d/%Y'])
    lease_end = serializers.DateField(write_only=True, input_formats=['%Y-%m-%d', '%m/%d/%Y'])

    class Meta:
        model = CustomUser
        fields = ['email', 'name', 'phone', 'password', 'property_id', 'property_title', 'lease_start', 'lease_end']

    def validate_phone(self, value):
        if value:
            validator = RegexValidator(
                regex=r'^\+?1?\d{9,15}$',
                message="Phone number must be between 9 and 15 digits."
            )
            validator(value)
        return value

    def validate(self, data):
        logger.debug(f"AddTenantSerializer input data: {data}")
        # Ensure either property_id or property_title is provided
        if not data.get('property') and not data.get('property_title'):
            raise serializers.ValidationError({'property': 'Either property_id or property_title must be provided.'})
        # If property_title is provided, resolve it to a Property object
        if data.get('property_title'):
            request = self.context.get('request')
            if not request or not request.user.is_authenticated:
                raise serializers.ValidationError({'property_title': 'Authenticated landlord required.'})
            try:
                property = Property.objects.get(title=data['property_title'], landlord=request.user)
                data['property'] = property
            except Property.DoesNotExist:
                raise serializers.ValidationError({'property_title': 'Property not found or not owned by you.'})
        # Ensure the property belongs to the landlord
        if data.get('property') and data['property'].landlord != self.context['request'].user:
            raise serializers.ValidationError({'property': 'You can only assign tenants to your own properties.'})
        # Check if the property has available units
        active_tenants = data['property'].tenants.filter(lease_end__gte=timezone.now().date()).count()
        if active_tenants >= data['property'].number_of_units:
            raise serializers.ValidationError({'property': 'Cannot assign tenant: Property is fully occupied.'})
        # Ensure email is unique
        if CustomUser.objects.filter(email=data['email']).exists():
            raise serializers.ValidationError({'email': 'This email is already in use.'})
        # Ensure phone is unique if provided
        if data.get('phone') and CustomUser.objects.filter(phone=data['phone']).exists():
            raise serializers.ValidationError({'phone': 'This phone number is already in use.'})
        # Ensure lease_end is after lease_start
        if data['lease_start'] >= data['lease_end']:
            raise serializers.ValidationError({'lease_end': 'Lease end date must be after lease start date.'})
        return data

    def create(self, validated_data):
        property = validated_data.pop('property')
        lease_start = validated_data.pop('lease_start')
        lease_end = validated_data.pop('lease_end')
        validated_data.pop('property_title', None)
        # Create the user with role 'tenant'
        user = CustomUser.objects.create_user(
            email=validated_data['email'],
            name=validated_data['name'],
            phone=validated_data.get('phone'),
            password=validated_data['password'],
            role='tenant'
        )
        # Create the Tenant record
        Tenant.objects.create(
            user=user,
            property=property,
            lease_start=lease_start,
            lease_end=lease_end
        )
        return user

class LoginSerializer(serializers.Serializer):
    email_or_phone = serializers.CharField()
    password = serializers.CharField()

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomUser
        fields = ['email', 'name', 'phone', 'role']

class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()

class ResetPasswordSerializer(serializers.Serializer):
    uidb64 = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(min_length=8)