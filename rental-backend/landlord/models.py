from django.db import models
from django.utils import timezone
from cloudinary.models import CloudinaryField
from users.models import CustomUser
from django.db.models import JSONField

class Property(models.Model):
    landlord = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='properties')
    title = models.CharField(max_length=100)
    description = models.TextField()
    address = models.CharField(max_length=255)
    rent_amount = models.DecimalField(max_digits=10, decimal_places=2)
    number_of_units = models.PositiveIntegerField(default=1)
    water_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    trash_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    electricity_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    other_fees = JSONField(default=dict)
    rules = models.TextField(blank=True)
    is_available = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def update_availability(self):
        """Update is_available based on active tenant count."""
        active_tenants = self.tenants.filter(lease_end__gte=timezone.now().date()).count()
        self.is_available = active_tenants < self.number_of_units
        self.save()

    def __str__(self):
        return self.title

class PropertyImage(models.Model):
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='images')
    image = CloudinaryField('image', blank=True, null=True)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Image for {self.property.title}"

class Tenant(models.Model):
    user = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='tenant_profiles')
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='tenants')
    lease_start = models.DateField()
    lease_end = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        self.property.update_availability()

    def delete(self, *args, **kwargs):
        property = self.property
        super().delete(*args, **kwargs)
        property.update_availability()

    def __str__(self):
        return f"{self.user.name} - {self.property.title}"

class Payment(models.Model):
    PAYMENT_TYPES = [
        ('rent', 'Rent'),
        ('water', 'Water'),
        ('trash', 'Trash Disposal'),
        ('electricity', 'Electricity'),
        ('other', 'Other'),
    ]
    tenant = models.ForeignKey(Tenant, on_delete=models.CASCADE, related_name='payments')
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='payments')
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    payment_type = models.CharField(max_length=20, choices=PAYMENT_TYPES, default='rent')
    payment_type_detail = models.CharField(max_length=50, blank=True, null=True)
    due_date = models.DateField()
    paid_date = models.DateField(null=True, blank=True)
    is_paid = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    payment_period = models.CharField(max_length=7, blank=True, null=True)

    def is_overdue(self):
        return not self.is_paid and self.due_date < timezone.now().date()

    def __str__(self):
        detail = f" - {self.payment_type_detail}" if self.payment_type_detail else ""
        return f"{self.tenant.user.name} - {self.payment_type}{detail} - {self.amount} - {self.due_date}"