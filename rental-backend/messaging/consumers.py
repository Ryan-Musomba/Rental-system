# messaging/consumers.py
import json
import logging
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from .models import Message
from users.models import CustomUser
from landlord.models import Tenant
from urllib.parse import unquote

logger = logging.getLogger(__name__)

class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.other_user_email = unquote(self.scope['url_route']['kwargs']['email'])
        logger.info(f"WebSocket connecting to email: {self.other_user_email}")
        user = self.scope['user']
        if not user.is_authenticated:
            logger.warning("WebSocket connection rejected: User not authenticated")
            await self.close(code=4001)
            return
        user1 = user.email
        user2 = self.other_user_email
        self.room_group_name = f'chat_{"_".join(sorted([user1, user2]))}'
        logger.info(f"Joining room: {self.room_group_name}")
        await self.channel_layer.group_add(self.room_group_name, self.channel_name)
        await self.accept()
        logger.info(f"WebSocket connection accepted for user: {user.email}")

    async def disconnect(self, close_code):
        if hasattr(self, 'room_group_name'):
            logger.info(f"Disconnecting from room: {self.room_group_name}, close code: {close_code}")
            await self.channel_layer.group_discard(self.room_group_name, self.channel_name)

    async def receive(self, text_data):
        logger.debug(f"Received message: {text_data}")
        try:
            text_data_json = json.loads(text_data)
            content = text_data_json['content']
            sender = self.scope['user']
            recipient = await database_sync_to_async(CustomUser.objects.get)(email=self.other_user_email)
            if sender.role == 'tenant':
                tenant = await database_sync_to_async(Tenant.objects.get)(user=sender)
                if tenant.property.landlord != recipient:
                    logger.warning(f"Tenant {sender.email} attempted to message non-landlord {recipient.email}")
                    return
            elif sender.role == 'landlord':
                if not await database_sync_to_async(Tenant.objects.filter)(user=recipient, property__landlord=sender).exists():
                    logger.warning(f"Landlord {sender.email} attempted to message non-tenant {recipient.email}")
                    return
            message = await database_sync_to_async(Message.objects.create)(
                sender=sender,
                recipient=recipient,
                content=content
            )
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'chat_message',
                    'message': {
                        'id': message.id,
                        'sender': sender.email,
                        'recipient': recipient.email,
                        'content': content,
                        'sent_at': str(message.sent_at),
                        'is_read': message.is_read
                    }
                }
            )
            logger.debug(f"Message sent to group: {self.room_group_name}")
        except Exception as e:
            logger.error(f"Error processing message: {str(e)}")

    async def chat_message(self, event):
        logger.debug(f"Sending message to client: {event['message']}")
        await self.send(text_data=json.dumps(event['message']))