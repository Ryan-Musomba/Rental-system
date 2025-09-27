from django.core.mail import send_mail
from django.conf import settings
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.encoding import force_bytes, force_str
from .serializers import RegisterSerializer, AddTenantSerializer, LoginSerializer, UserSerializer, ForgotPasswordSerializer, ResetPasswordSerializer
from .models import CustomUser
import logging

logger = logging.getLogger(__name__)

class RegisterView(APIView):
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            refresh = RefreshToken.for_user(user)
            return Response({
                'refresh': str(refresh),
                'access': str(refresh.access_token),
                'role': user.role
            }, status=status.HTTP_201_CREATED)
        logger.error(f"RegisterView errors: {serializer.errors}")
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class AddTenantView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        logger.debug(f"AddTenantView received data: {request.data}")
        if request.user.role != 'landlord':
            return Response({'error': 'Only landlords can add tenants'}, status=status.HTTP_403_FORBIDDEN)
        serializer = AddTenantSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            user = serializer.save()
            try:
                send_mail(
                    subject='Welcome to Rental App',
                    message=f'Hello {user.name},\n\nYour landlord has created an account for you. Please log in at {settings.FRONTEND_URL}/login to access your tenant dashboard.\n\nBest regards,\nRental App Team',
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                    fail_silently=False
                )
            except Exception as e:
                logger.error(f"Failed to send welcome email to {user.email}: {str(e)}")
                return Response({
                    'email': user.email,
                    'name': user.name,
                    'phone': user.phone,
                    'role': user.role,
                    'warning': 'Tenant created, but failed to send welcome email'
                }, status=status.HTTP_201_CREATED)
            return Response({
                'email': user.email,
                'name': user.name,
                'phone': user.phone,
                'role': user.role
            }, status=status.HTTP_201_CREATED)
        logger.error(f"AddTenantView errors: {serializer.errors}")
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class LoginView(APIView):
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if serializer.is_valid():
            email_or_phone = serializer.validated_data['email_or_phone']
            password = serializer.validated_data['password']
            user = None
            if '@' in email_or_phone:
                user = authenticate(email=email_or_phone, password=password)
            else:
                try:
                    user_obj = CustomUser.objects.get(phone=email_or_phone)
                    user = authenticate(email=user_obj.email, password=password)
                except CustomUser.DoesNotExist:
                    return Response({'error': 'Invalid phone number or password'}, status=status.HTTP_401_UNAUTHORIZED)
            if user:
                refresh = RefreshToken.for_user(user)
                return Response({
                    'refresh': str(refresh),
                    'access': str(refresh.access_token),
                    'role': user.role
                }, status=status.HTTP_200_OK)
            return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)
        logger.error(f"LoginView errors: {serializer.errors}")
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class ForgotPasswordView(APIView):
    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        if serializer.is_valid():
            email = serializer.validated_data['email']
            try:
                user = CustomUser.objects.get(email=email)
                token = PasswordResetTokenGenerator().make_token(user)
                uidb64 = urlsafe_base64_encode(force_bytes(user.pk))
                reset_link = f"{settings.FRONTEND_URL}/reset-password/{uidb64}/{token}/"
                send_mail(
                    subject='Password Reset Request',
                    message=f'Click the link to reset your password: {reset_link}',
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[email],
                )
                return Response({'message': 'Password reset email sent'}, status=status.HTTP_200_OK)
            except CustomUser.DoesNotExist:
                return Response({'error': 'Email not found'}, status=status.HTTP_400_BAD_REQUEST)
        logger.error(f"ForgotPasswordView errors: {serializer.errors}")
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class ResetPasswordView(APIView):
    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        if serializer.is_valid():
            try:
                uidb64 = serializer.validated_data['uidb64']
                token = serializer.validated_data['token']
                password = serializer.validated_data['password']
                uid = force_str(urlsafe_base64_decode(uidb64))
                user = CustomUser.objects.get(pk=uid)
                if PasswordResetTokenGenerator().check_token(user, token):
                    user.set_password(password)
                    user.save()
                    return Response({'message': 'Password reset successful'}, status=status.HTTP_200_OK)
                return Response({'error': 'Invalid or expired token'}, status=status.HTTP_400_BAD_REQUEST)
            except (CustomUser.DoesNotExist, ValueError):
                return Response({'error': 'Invalid user or token'}, status=status.HTTP_400_BAD_REQUEST)
        logger.error(f"ResetPasswordView errors: {serializer.errors}")
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class UserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data, status=status.HTTP_200_OK)