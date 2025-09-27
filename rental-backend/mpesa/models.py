from django.db import models
from landlord.models import Payment

class MpesaRequest(models.Model):
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name='mpesa_requests')
    phone_number = models.CharField(max_length=15)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    account_reference = models.CharField(max_length=50)
    transaction_desc = models.CharField(max_length=100)
    timestamp = models.DateTimeField(auto_now_add=True)
    checkout_request_id = models.CharField(max_length=50, blank=True, null=True)

    def __str__(self):
        return f"M-Pesa Request {self.id} for Payment {self.payment.id}"

class MpesaResponse(models.Model):
    request = models.ForeignKey(MpesaRequest, on_delete=models.CASCADE, related_name='responses')
    response_code = models.CharField(max_length=10)
    response_description = models.TextField()
    merchant_request_id = models.CharField(max_length=50)
    checkout_request_id = models.CharField(max_length=50)
    customer_message = models.TextField()
    timestamp = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"M-Pesa Response {self.id} for Request {self.request.id}"