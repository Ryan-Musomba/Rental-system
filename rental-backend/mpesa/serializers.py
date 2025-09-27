from rest_framework import serializers
from .models import MpesaRequest, MpesaResponse
from landlord.models import Payment
import re

class MpesaRequestSerializer(serializers.ModelSerializer):
    payment = serializers.PrimaryKeyRelatedField(queryset=Payment.objects.all())

    class Meta:
        model = MpesaRequest
        fields = ['id', 'payment', 'phone_number', 'amount', 'account_reference', 'transaction_desc', 'timestamp', 'checkout_request_id']

    def validate_phone_number(self, value):
        value = re.sub(r'[^0-9+]', '', value)
        if value.startswith('+254') and len(value) == 13:
            return value
        if value.startswith('254') and len(value) == 12:
            return '+' + value
        if value.startswith('0') and len(value) == 10:
            return '+254' + value[1:]
        if len(value) == 9 and value.isdigit():
            return '+254' + value
        raise serializers.ValidationError(
            "Phone number must be in a valid Kenyan format. "
            "Accepted formats: +2547XXXXXXXX, 2547XXXXXXXX, 07XXXXXXXX, or 7XXXXXXXX"
        )

    def validate(self, data):
        payment = data['payment']
        
        if len(data['account_reference']) > 24:
            raise serializers.ValidationError("Account reference must be 24 characters or less.")
        if len(data['transaction_desc']) > 20:
            raise serializers.ValidationError("Transaction description must be 20 characters or less.")
        return data

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        ret['amount'] = float(instance.amount)
        return ret

class MpesaResponseSerializer(serializers.ModelSerializer):
    class Meta:
        model = MpesaResponse
        fields = ['id', 'request', 'response_code', 'response_description', 'merchant_request_id', 'checkout_request_id', 'customer_message', 'timestamp']