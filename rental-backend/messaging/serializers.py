# messaging/serializers.py
from rest_framework import serializers
from .models import Message
from users.models import CustomUser
from landlord.models import Tenant

class MessageSerializer(serializers.ModelSerializer):
    recipient_email = serializers.EmailField(write_only=True)

    class Meta:
        model = Message
        fields = ['id', 'sender', 'recipient', 'content', 'sent_at', 'is_read', 'recipient_email']
        extra_kwargs = {
            'sender': {'read_only': True},
            'recipient': {'read_only': True},
        }

    def validate(self, data):
        recipient_email = data.get('recipient_email')
        try:
            recipient = CustomUser.objects.get(email=recipient_email)
        except CustomUser.DoesNotExist:
            raise serializers.ValidationError({'recipient_email': 'Recipient not found'})
        user = self.context['request'].user
        if user.role == 'tenant':
            try:
                tenant = Tenant.objects.get(user=user)
                if tenant.property.landlord != recipient:
                    raise serializers.ValidationError({'recipient_email': 'Tenants can only message their landlord'})
            except Tenant.DoesNotExist:
                raise serializers.ValidationError({'recipient_email': 'No landlord assigned'})
        elif user.role == 'landlord':
            if not Tenant.objects.filter(user=recipient, property__landlord=user).exists():
                raise serializers.ValidationError({'recipient_email': 'You can only message your tenants'})
        return data

    def create(self, validated_data):
        recipient_email = validated_data.pop('recipient_email')
        recipient = CustomUser.objects.get(email=recipient_email)
        message = Message.objects.create(sender=self.context['request'].user, recipient=recipient, **validated_data)
        return message