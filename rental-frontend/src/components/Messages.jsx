// src/components/Messages.js
import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';

const Messages = () => {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');
  const [landlord, setLandlord] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const messagesEndRef = useRef(null);
  const wsRef = useRef(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await axios.get('http://localhost:8000/api/landlord/tenant/property/', {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        setLandlord({
          email: res.data.lease_terms.landlord_email,
          name: res.data.lease_terms.landlord_name,
        });
      } catch (err) {
        setError('Failed to fetch landlord');
        console.error(err);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    if (!landlord) return;

    fetchMessages(landlord.email, 0);

    const token = localStorage.getItem('token');
    wsRef.current = new WebSocket(`ws://localhost:8000/ws/chat/${landlord.email}/?token=${token}`);

    wsRef.current.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setMessages((prev) => [...prev, data]);
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      if (data.recipient === localStorage.getItem('email') && !data.is_read) {
        handleMarkRead(data.id);
      }
    };

    wsRef.current.onclose = () => console.log('WebSocket closed');

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, [landlord]);

  const fetchMessages = async (recipientEmail, offsetNum) => {
    setLoading(true);
    try {
      const res = await axios.get(`http://localhost:8000/api/messaging/messages/?recipient_email=${recipientEmail}&offset=${offsetNum}&limit=20`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      setMessages(prev => offsetNum === 0 ? res.data.results : [...res.data.results, ...prev]);
      setHasNextPage(!!res.data.next);
      setOffset(offsetNum + 20);
    } catch (err) {
      setError('Failed to fetch messages');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadMore = () => {
    if (hasNextPage && landlord) {
      fetchMessages(landlord.email, offset);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim() || !landlord || wsRef.current?.readyState !== WebSocket.OPEN) {
      setError('Cannot send message');
      return;
    }
    wsRef.current.send(JSON.stringify({ content: message }));
    setMessage('');
  };

  const handleMarkRead = async (messageId) => {
    try {
      await axios.post(`http://localhost:8000/api/messaging/messages/${messageId}/read/`, {}, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      setMessages(messages.map(msg => msg.id === messageId ? { ...msg, is_read: true } : msg));
    } catch (err) {
      setError('Failed to mark message as read');
      console.error(err);
    }
  };

  if (!landlord) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  return (
    <div className="bg-white p-6 rounded-lg shadow-lg h-[calc(100vh-150px)] flex flex-col">
      <h3 className="text-lg font-semibold mb-4">Messages with {landlord.name}</h3>
      {error && <p className="text-red-500 mb-4">{error}</p>}
      <div className="flex-1 overflow-y-auto mb-4">
        {hasNextPage && (
          <button
            onClick={loadMore}
            className="p-2 bg-blue-500 text-white rounded hover:bg-blue-600 mb-2"
          >
            Load More
          </button>
        )}
        {messages.map(msg => (
          <div
            key={msg.id}
            className={`mb-4 p-3 rounded-lg max-w-[70%] ${
              msg.sender === localStorage.getItem('email')
                ? 'bg-blue-100 ml-auto'
                : 'bg-gray-100 mr-auto'
            }`}
          >
            <p className="text-sm">{msg.content}</p>
            <p className="text-xs text-gray-500 mt-1">
              {new Date(msg.sent_at).toLocaleString()}
              {msg.recipient === localStorage.getItem('email') && !msg.is_read && (
                <button
                  onClick={() => handleMarkRead(msg.id)}
                  className="ml-2 text-green-500 hover:underline"
                >
                  Mark as Read
                </button>
              )}
            </p>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 p-3 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={loading || !landlord}
          className={`p-3 rounded ${loading || !landlord ? 'bg-blue-300' : 'bg-blue-500 hover:bg-blue-600'} text-white`}
        >
          Send
        </button>
      </form>
    </div>
  );
};

export default Messages;