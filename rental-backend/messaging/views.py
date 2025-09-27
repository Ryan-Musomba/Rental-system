from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.pagination import LimitOffsetPagination
from django.db.models import Q
from django.utils import timezone
from .models import Message
from .serializers import MessageSerializer
from users.models import CustomUser  # Added this import
from landlord.models import Tenant

class MessagePagination(LimitOffsetPagination):
    default_limit = 20
    max_limit = 100

class MessageListView(APIView):
    permission_classes = [IsAuthenticated]
    pagination_class = MessagePagination

    def get(self, request):
        recipient_email = request.query_params.get('recipient_email')
        if not recipient_email:
            return Response({'error': 'recipient_email required'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            recipient = CustomUser.objects.get(email=recipient_email)  # Replaced User with CustomUser
        except CustomUser.DoesNotExist:  # Replaced User with CustomUser
            return Response({'error': 'Recipient not found'}, status=status.HTTP_404_NOT_FOUND)
        if request.user.role == 'tenant':
            try:
                tenant = Tenant.objects.get(user=request.user)
                if tenant.property.landlord != recipient:
                    return Response({'error': 'Tenants can only message their landlord'}, status=status.HTTP_403_FORBIDDEN)
            except Tenant.DoesNotExist:
                return Response({'error': 'No landlord assigned'}, status=status.HTTP_400_BAD_REQUEST)
        elif request.user.role == 'landlord':
            if not Tenant.objects.filter(user=recipient, property__landlord=request.user).exists():
                return Response({'error': 'You can only message your tenants'}, status=status.HTTP_403_FORBIDDEN)
        messages = Message.objects.filter(
            Q(sender=request.user, recipient=recipient) |
            Q(recipient=request.user, sender=recipient)
        ).order_by('sent_at')
        unread = messages.filter(recipient=request.user, is_read=False)
        unread.update(is_read=True)
        since = request.query_params.get('since')
        if since:
            messages = messages.filter(sent_at__gt=since)
            serializer = MessageSerializer(messages, many=True)
            return Response(serializer.data)
        paginator = self.pagination_class()
        page = paginator.paginate_queryset(messages, request)
        serializer = MessageSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

class SendMessageView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = MessageSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class ConversationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != 'landlord':
            return Response({'error': 'Unauthorized'}, status=status.HTTP_403_FORBIDDEN)
        tenants = Tenant.objects.filter(property__landlord=request.user)
        conversations = []
        for tenant in tenants:
            unread_count = Message.objects.filter(sender=tenant.user, recipient=request.user, is_read=False).count()
            last_message = Message.objects.filter(
                Q(sender=request.user, recipient=tenant.user) |
                Q(recipient=request.user, sender=tenant.user)
            ).order_by('-sent_at').first()
            conversations.append({
                'tenant_name': tenant.user.name,
                'tenant_email': tenant.user.email,
                'unread_count': unread_count,
                'last_message': last_message.content if last_message else None,
                'last_sent_at': last_message.sent_at if last_message else None
            })
        conversations.sort(key=lambda x: x['last_sent_at'] or timezone.now(), reverse=True)
        return Response(conversations)

# Optional: Add if needed
class MarkMessageReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        message_id = request.data.get('message_id')
        if not message_id:
            return Response({'error': 'message_id required'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            message = Message.objects.get(id=message_id, recipient=request.user)
            message.is_read = True
            message.save()
            return Response({'status': 'Message marked as read'}, status=status.HTTP_200_OK)
        except Message.DoesNotExist:
            return Response({'error': 'Message not found'}, status=status.HTTP_404_NOT_FOUND)