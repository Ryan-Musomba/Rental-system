from django.core.mail import send_mail
from django.conf import settings
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from .models import Property, Tenant, Payment
from .serializers import PropertySerializer, TenantSerializer, PaymentSerializer
from django.utils import timezone
import csv
from io import StringIO
from django.db import models
from datetime import timedelta
from dateutil.relativedelta import relativedelta
from rest_framework.pagination import PageNumberPagination

class StandardResultsSetPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 100

class PropertyListCreateView(APIView):
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination

    def get(self, request):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        properties = Property.objects.filter(landlord=request.user).order_by('-created_at')
        for property in properties:
            property.update_availability()  # Ensure availability is up-to-date
        paginator = self.pagination_class()
        page = paginator.paginate_queryset(properties, request)
        serializer = PropertySerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    def post(self, request):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        serializer = PropertySerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class PropertyDeleteView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, property_id):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        try:
            property = Property.objects.get(id=property_id, landlord=request.user)
            if property.tenants.filter(lease_end__gte=timezone.now().date()).exists():
                return Response({'error': 'Cannot delete property with active tenants'}, status=status.HTTP_400_BAD_REQUEST)
            property.delete()
            return Response({'message': 'Property deleted successfully'}, status=status.HTTP_200_OK)
        except Property.DoesNotExist:
            return Response({'error': 'Property not found or not yours'}, status=status.HTTP_404_NOT_FOUND)

    def put(self, request, property_id):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        try:
            property = Property.objects.get(id=property_id, landlord=request.user)
            serializer = PropertySerializer(property, data=request.data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data, status=status.HTTP_200_OK)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        except Property.DoesNotExist:
            return Response({'error': 'Property not found or not yours'}, status=status.HTTP_404_NOT_FOUND)

class PropertyTenantsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, property_id):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        try:
            property = Property.objects.get(id=property_id, landlord=request.user)
            property.update_availability()  # Update availability before returning
            current_tenants = Tenant.objects.filter(property=property, lease_end__gte=timezone.now().date())
            previous_tenants = Tenant.objects.filter(property=property, lease_end__lt=timezone.now().date())
            current_serializer = TenantSerializer(current_tenants, many=True)
            previous_serializer = TenantSerializer(previous_tenants, many=True)
            return Response({
                'current_tenants': current_serializer.data,
                'previous_tenants': previous_serializer.data,
                'available_units': property.number_of_units - current_tenants.count()
            }, status=status.HTTP_200_OK)
        except Property.DoesNotExist:
            return Response({'error': 'Property not found or not yours'}, status=status.HTTP_404_NOT_FOUND)

class TenantListCreateView(APIView):
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination

    def get(self, request):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        tenants = Tenant.objects.filter(property__landlord=request.user).order_by('-created_at')
        property_id = request.query_params.get('property_id')
        if property_id:
            try:
                property = Property.objects.get(id=property_id, landlord=request.user)
                tenants = tenants.filter(property=property)
            except Property.DoesNotExist:
                return Response({'error': 'Property not found or not yours'}, status=status.HTTP_404_NOT_FOUND)
        paginator = self.pagination_class()
        page = paginator.paginate_queryset(tenants, request)
        serializer = TenantSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    def post(self, request):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        serializer = TenantSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            property = serializer.validated_data['property']
            if property.landlord != request.user:
                return Response({'error': 'You can only assign tenants to your own properties'}, status=status.HTTP_403_FORBIDDEN)
            serializer.save()
            tenant_user = serializer.validated_data['user']
            try:
                send_mail(
                    subject='Welcome to Rental App',
                    message=f'Hello {tenant_user.name},\n\nYour account has been created by your landlord. Please log in at {settings.FRONTEND_URL}/login to access your tenant dashboard.\n\nBest regards,\nRental App Team',
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[tenant_user.email],
                    fail_silently=True
                )
            except Exception as e:
                print(f"Failed to send email: {str(e)}")
                return Response({
                    'data': serializer.data,
                    'warning': 'Tenant assigned, but failed to send welcome email'
                }, status=status.HTTP_201_CREATED)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class TenantRemoveView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, tenant_id):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        try:
            tenant = Tenant.objects.get(id=tenant_id, property__landlord=request.user)
            tenant.delete()  # This will trigger update_availability via Tenant.delete
            return Response({'message': 'Tenant removed successfully'}, status=status.HTTP_200_OK)
        except Tenant.DoesNotExist:
            return Response({'error': 'Tenant not found or not yours'}, status=status.HTTP_404_NOT_FOUND)

class TenantChangePropertyView(APIView):
    permission_classes = [IsAuthenticated]

    def put(self, request, tenant_id):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        try:
            tenant = Tenant.objects.get(id=tenant_id, property__landlord=request.user)
            data = request.data.copy()
            if 'property_id' in data:
                try:
                    new_property = Property.objects.get(id=data['property_id'], landlord=request.user)
                    active_tenants = new_property.tenants.filter(lease_end__gte=timezone.now().date()).count()
                    if active_tenants >= new_property.number_of_units:
                        return Response({'error': 'Cannot assign tenant: Property is fully occupied'}, status=status.HTTP_400_BAD_REQUEST)
                    data['property'] = new_property.id
                except Property.DoesNotExist:
                    return Response({'error': 'Property not found or not yours'}, status=status.HTTP_404_NOT_FOUND)
            serializer = TenantSerializer(tenant, data=data, partial=True)
            if serializer.is_valid():
                serializer.save()
                return Response(serializer.data, status=status.HTTP_200_OK)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        except Tenant.DoesNotExist:
            return Response({'error': 'Tenant not found or not yours'}, status=status.HTTP_404_NOT_FOUND)

class PaymentListView(APIView):
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination

    def get(self, request):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        property_id = request.query_params.get('property_id')
        tenant_id = request.query_params.get('tenant_id')
        payment_type = request.query_params.get('payment_type')
        payments = Payment.objects.filter(property__landlord=request.user).order_by('-created_at')
        if property_id:
            try:
                property = Property.objects.get(id=property_id, landlord=request.user)
                payments = payments.filter(property=property)
            except Property.DoesNotExist:
                return Response({'error': 'Property not found or not yours'}, status=status.HTTP_404_NOT_FOUND)
        if tenant_id:
            try:
                tenant = Tenant.objects.get(id=tenant_id, property__landlord=request.user)
                payments = payments.filter(tenant=tenant)
            except Tenant.DoesNotExist:
                return Response({'error': 'Tenant not found or not yours'}, status=status.HTTP_404_NOT_FOUND)
        if payment_type:
            payments = payments.filter(payment_type=payment_type)
        paginator = self.pagination_class()
        page = paginator.paginate_queryset(payments, request)
        serializer = PaymentSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

class FinancialReportView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        property_id = request.query_params.get('property_id')
        payments = Payment.objects.filter(property__landlord=request.user, is_paid=True)
        if property_id:
            try:
                property = Property.objects.get(id=property_id, landlord=request.user)
                payments = payments.filter(property=property)
            except Property.DoesNotExist:
                return Response({'error': 'Property not found or not yours'}, status=status.HTTP_404_NOT_FOUND)
        total_income = float(sum(payment.amount for payment in payments))
        output = StringIO()
        writer = csv.writer(output)
        writer.writerow(['Tenant', 'Property', 'Amount', 'Payment Type', 'Paid Date', 'Payment Period'])
        for payment in payments:
            writer.writerow([payment.tenant.user.name, payment.property.title, float(payment.amount), payment.payment_type, payment.paid_date, payment.payment_period])
        csv_data = output.getvalue()
        output.close()
        return Response({'total_income': total_income, 'csv_data': csv_data})

class AnalyticsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        properties = Property.objects.filter(landlord=request.user)
        for property in properties:
            property.update_availability()
        total_properties = properties.count()
        occupied = properties.filter(tenants__lease_end__gte=timezone.now().date()).distinct().count()
        total_income = float(Payment.objects.filter(property__landlord=request.user, is_paid=True).aggregate(total=models.Sum('amount'))['total'] or 0)
        overdue_payments = Payment.objects.filter(property__landlord=request.user, is_paid=False, due_date__lt=timezone.now().date()).count()
        return Response({
            'total_properties': total_properties,
            'occupied_properties': occupied,
            'vacant_properties': total_properties - occupied,
            'total_income': total_income,
            'overdue_payments': overdue_payments
        })

class TenantPropertyView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'tenant':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        try:
            tenant = Tenant.objects.get(user=request.user)
            property = tenant.property
            property.update_availability()
            serializer = PropertySerializer(property)
            lease_data = TenantSerializer(tenant)
            return Response({
                'property': serializer.data,
                'lease_terms': {
                    'lease_start': lease_data.data['lease_start'],
                    'lease_end': lease_data.data['lease_end'],
                    'rent_amount': float(serializer.data['rent_amount']),
                    'landlord_email': property.landlord.email,
                    'landlord_name': property.landlord.name
                }
            })
        except Tenant.DoesNotExist:
            return Response({'error': 'No property assigned to this tenant'}, status=status.HTTP_404_NOT_FOUND)

class TenantPaymentHistoryView(APIView):
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination

    def get(self, request):
        if request.user.role != 'tenant':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        try:
            tenant = Tenant.objects.get(user=request.user)
            payments = Payment.objects.filter(tenant=tenant).order_by('-created_at')
            paginator = self.pagination_class()
            page = paginator.paginate_queryset(payments, request)
            serializer = PaymentSerializer(page, many=True)
            return paginator.get_paginated_response(serializer.data)
        except Tenant.DoesNotExist:
            return Response({'error': 'No tenant profile found'}, status=status.HTTP_404_NOT_FOUND)

class TenantRentDueView(APIView):
    permission_classes = [IsAuthenticated]
    pagination_class = StandardResultsSetPagination

    def get(self, request):
        if request.user.role != 'tenant':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        try:
            tenant = Tenant.objects.get(user=request.user)
            today = timezone.now().date()
            lease_end = tenant.lease_end
            payments = Payment.objects.filter(
                tenant=tenant,
                is_paid=False,
                due_date__lte=lease_end
            ).order_by('due_date')

            current_date = tenant.lease_start
            while current_date <= lease_end:
                period = current_date.strftime('%Y-%m')
                if not payments.filter(payment_period=period, payment_type='rent').exists():
                    due_date = current_date.replace(day=1) + relativedelta(months=1) - timedelta(days=1)
                    Payment.objects.create(
                        tenant=tenant,
                        property=tenant.property,
                        amount=tenant.property.rent_amount,
                        payment_type='rent',
                        due_date=due_date,
                        payment_period=period
                    )

                utility_types = ['water', 'trash', 'electricity']
                for util_type in utility_types:
                    util_price = getattr(tenant.property, f'{util_type}_price', 0)
                    if util_price > 0 and not payments.filter(payment_period=period, payment_type=util_type).exists():
                        due_date = current_date.replace(day=1) + relativedelta(months=1) - timedelta(days=1)
                        Payment.objects.create(
                            tenant=tenant,
                            property=tenant.property,
                            amount=util_price,
                            payment_type=util_type,
                            due_date=due_date,
                            payment_period=period
                        )

                if tenant.property.other_fees:
                    for fee_name, fee_amount in tenant.property.other_fees.items():
                        if fee_amount > 0 and not payments.filter(payment_period=period, payment_type='other', payment_type_detail=fee_name).exists():
                            due_date = current_date.replace(day=1) + relativedelta(months=1) - timedelta(days=1)
                            Payment.objects.create(
                                tenant=tenant,
                                property=tenant.property,
                                amount=fee_amount,
                                payment_type='other',
                                payment_type_detail=fee_name,
                                due_date=due_date,
                                payment_period=period
                            )

                current_date = current_date + relativedelta(months=1)

            payments = Payment.objects.filter(
                tenant=tenant,
                is_paid=False,
                due_date__lte=lease_end
            ).order_by('due_date')

            paginator = self.pagination_class()
            page = paginator.paginate_queryset(payments, request)
            serializer = PaymentSerializer(page, many=True)

            return paginator.get_paginated_response({
                'pending_payments': serializer.data,
                'count': payments.count()
            })
        except Tenant.DoesNotExist:
            return Response({'error': 'No tenant profile found'}, status=status.HTTP_404_NOT_FOUND)