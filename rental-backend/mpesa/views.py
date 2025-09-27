from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from django.conf import settings
import requests
from .models import MpesaRequest, MpesaResponse
from .serializers import MpesaRequestSerializer, MpesaResponseSerializer
from landlord.models import Payment
import base64
from datetime import datetime
import logging
import re

logger = logging.getLogger(__name__)

def get_access_token():
    """Generate M-Pesa access token."""
    auth = base64.b64encode(
        f'{settings.MPESA_CONSUMER_KEY}:{settings.MPESA_CONSUMER_SECRET}'.encode()
    ).decode()
    try:
        response = requests.get(
            'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
            headers={'Authorization': f'Basic {auth}'}
        )
        response.raise_for_status()
        return response.json()['access_token']
    except requests.RequestException as e:
        logger.error(f"Access token error: {e}, Response: {e.response.text if e.response else 'No response'}")
        raise Exception(f"Access token error: {e}")

def format_phone_number(phone):
    """Format phone number to 254XXXXXXXXX."""
    phone = re.sub(r'[^0-9+]', '', phone)
    if phone.startswith('+254') and len(phone) == 13:
        return phone[1:]  # Remove '+' for API
    if phone.startswith('254') and len(phone) == 12:
        return phone
    if phone.startswith('0') and len(phone) == 10:
        return '254' + phone[1:]
    if len(phone) == 9 and phone.isdigit():
        return '254' + phone
    raise ValueError(
        "Invalid phone number. Must be in format: +2547XXXXXXXX, 2547XXXXXXXX, 07XXXXXXXX, or 7XXXXXXXX"
    )

@api_view(['POST'])
def stk_push(request):
    """Handle M-Pesa STK Push request."""
    serializer = MpesaRequestSerializer(data=request.data)
    if not serializer.is_valid():
        logger.error(f"Serializer error: {serializer.errors}")
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    payment = serializer.validated_data['payment']
    try:
        # Authorization check
        if payment.tenant.user != request.user:
            return Response({'error': 'Unauthorized payment'}, status=status.HTTP_403_FORBIDDEN)
        
        # Validate phone number
        phone = format_phone_number(serializer.validated_data['phone_number'])
        
        # Validate amount (must be positive integer)
        amount = float(payment.amount)
        if amount <= 0:
            raise ValueError("Amount must be a positive number")
        amount = int(amount)  # M-Pesa expects integer amount
        
        # Get access token
        access_token = get_access_token()
        
        # Generate timestamp and password
        timestamp = datetime.now().strftime('%Y%m%d%H%M%S')
        password = base64.b64encode(
            f'{settings.MPESA_SHORTCODE}{settings.MPESA_PASSKEY}{timestamp}'.encode()
        ).decode()
        
        # Prepare payload with correct CallBackURL
        callback_url = f"{settings.MPESA_CALLBACK_URL}"
        payload = {
            'BusinessShortCode': settings.MPESA_SHORTCODE,
            'Password': password,
            'Timestamp': timestamp,
            'TransactionType': 'CustomerPayBillOnline',
            'Amount': str(amount),
            'PartyA': phone,
            'PartyB': settings.MPESA_SHORTCODE,
            'PhoneNumber': phone,
            'CallBackURL': callback_url,
            'AccountReference': serializer.validated_data['account_reference'][:24],
            'TransactionDesc': serializer.validated_data['transaction_desc'][:20]
        }
        
        # Log the payload for debugging
        logger.info(f"STK Push payload: {payload}")
        
        # Make STK Push request
        response = requests.post(
            'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
            json=payload,
            headers={'Authorization': f'Bearer {access_token}'}
        )
        response.raise_for_status()
        data = response.json()
        
        # Log the full response for debugging
        logger.info(f"M-Pesa STK Push response: {data}")
        
        # Save M-Pesa request
        mpesa_request = serializer.save(checkout_request_id=data.get('CheckoutRequestID'))
        
        # Save M-Pesa response
        mpesa_response = MpesaResponse.objects.create(
            request=mpesa_request,
            response_code=data.get('ResponseCode', ''),
            response_description=data.get('ResponseDescription', ''),
            merchant_request_id=data.get('MerchantRequestID', ''),
            checkout_request_id=data.get('CheckoutRequestID', ''),
            customer_message=data.get('CustomerMessage', '')
        )
        
        # Check if the request was successful
        if data.get('ResponseCode') == '0':
            return Response(
                MpesaResponseSerializer(mpesa_response).data,
                status=status.HTTP_200_OK
            )
        else:
            error_message = data.get('errorMessage', 'M-Pesa request failed')
            logger.error(f"M-Pesa error: {error_message}")
            return Response(
                {'error': error_message},
                status=status.HTTP_400_BAD_REQUEST
            )
                       
    except ValueError as e:
        logger.error(f"Phone number or amount error: {e}")
        return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)
    except requests.RequestException as e:
        error_text = e.response.text if e.response else str(e)
        logger.error(f"M-Pesa request error: {error_text}")
        return Response(
            {'error': f'M-Pesa request failed: {error_text}'},
            status=status.HTTP_400_BAD_REQUEST
        )
    except Payment.DoesNotExist:
        logger.error("Payment not found")
        return Response({'error': 'Payment not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        logger.error(f"Unexpected error: {e}")
        return Response({'error': f'Unexpected error: {e}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

@api_view(['POST'])
def mpesa_callback(request):
    """Handle M-Pesa callback."""
    data = request.data.get('Body', {}).get('stkCallback', {})
    logger.info(f"Callback received: {data}")
    
    try:
        checkout_request_id = data.get('CheckoutRequestID')
        if not checkout_request_id:
            logger.error("No CheckoutRequestID in callback")
            return Response({'error': 'No CheckoutRequestID'}, status=status.HTTP_400_BAD_REQUEST)
        
        mpesa_request = MpesaRequest.objects.get(checkout_request_id=checkout_request_id)
        mpesa_response = MpesaResponse.objects.create(
            request=mpesa_request,
            response_code=str(data.get('ResultCode')),
            response_description=data.get('ResultDesc', 'Unknown error'),
            merchant_request_id=data.get('MerchantRequestID', ''),
            checkout_request_id=checkout_request_id,
            customer_message=data.get('ResultDesc', 'Unknown error')
        )
        
        if str(data.get('ResultCode')) == '0':
            mpesa_request.payment.is_paid = True
            mpesa_request.payment.paid_date = datetime.now().date()
            mpesa_request.payment.save()
            logger.info(f"Payment successful: {checkout_request_id}")
            return Response({'message': 'Payment successful'}, status=status.HTTP_200_OK)
            
        logger.error(f"Payment failed: {data.get('ResultDesc')}")
        return Response(
            {'error': f'Payment failed: {data.get("ResultDesc")}'},
            status=status.HTTP_400_BAD_REQUEST
        )
                       
    except MpesaRequest.DoesNotExist:
        logger.error(f"M-Pesa request not found: {checkout_request_id}")
        return Response({'error': 'M-Pesa request not found'}, status=status.HTTP_404_NOT_FOUND)
    except Exception as e:
        logger.error(f"Callback error: {e}")
        return Response({'error': f'Callback error: {e}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)