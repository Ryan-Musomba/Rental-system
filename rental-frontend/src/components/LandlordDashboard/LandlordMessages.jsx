import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';

const LandlordMessages = () => {
  const [conversations, setConversations] = useState([]);
  const [currentTenant, setCurrentTenant] = useState(null);
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const fetchConversations = async () => {
      try {
        const res = await axios.get('http://localhost:8000/api/messaging/conversations/', {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        setConversations(res.data);
      } catch (err) {
        setError('Failed to fetch conversations');
        console.error(err);
      }
    };
    fetchConversations();
  }, []);

  useEffect(() => {
    if (!currentTenant) return;
    fetchMessages(currentTenant.tenant_email, 0);
    const interval = setInterval(() => fetchMessages(currentTenant.tenant_email, 0), 10000);
    return () => clearInterval(interval);
  }, [currentTenant]);

  const fetchMessages = async (recipientEmail, offsetNum) => {
    setLoading(true);
    try {
      const res = await axios.get(`http://localhost:8000/api/messaging/messages/?recipient_email=${encodeURIComponent(recipientEmail)}&offset=${offsetNum}&limit=20`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      setMessages(prev => offsetNum === 0 ? res.data.results : [...res.data.results, ...prev]);
      setHasNextPage(!!res.data.next);
      setOffset(offsetNum + 20);
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      setError('Failed to fetch messages');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadMore = () => {
    if (hasNextPage && currentTenant) {
      fetchMessages(currentTenant.tenant_email, offset);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim() || !currentTenant) {
      setError('Cannot send message');
      return;
    }
    try {
      const res = await axios.post(
        'http://localhost:8000/api/messaging/send/',
        { recipient_email: currentTenant.tenant_email, content: message },
        { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
      );
      setMessages((prev) => [...prev, res.data]);
      setMessage('');
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setConversations((prev) =>
        prev.map((conv) =>
          conv.tenant_email === currentTenant.tenant_email
            ? { ...conv, last_message: res.data.content, last_sent_at: res.data.sent_at }
            : conv
        )
      );
    } catch (err) {
      setError('Failed to send message');
      console.error(err);
    }
  };

  return (
    <div className="flex h-[calc(100vh-150px)] bg-white rounded-lg border border-gray-200 shadow-lg">
      <div className="w-1/3 border-r border-gray-200 overflow-y-auto bg-gray-50">
        <h3 className="text-xl font-semibold p-4 text-gray-800 border-b border-gray-200">Conversations</h3>
        {conversations.map((conv) => (
          <div
            key={conv.tenant_email}
            onClick={() => setCurrentTenant(conv)}
            className={`p-4 cursor-pointer transition-colors ${
              currentTenant?.tenant_email === conv.tenant_email
                ? 'bg-teal-100 border-l-4 border-teal-600'
                : 'hover:bg-gray-100'
            }`}
          >
            <p className="font-semibold text-gray-800">{conv.tenant_name}</p>
            <p className="text-sm text-gray-500 truncate">{conv.last_message || 'No messages yet'}</p>
            {conv.unread_count > 0 && (
              <span className="bg-red-500 text-white px-2 py-1 rounded-full text-xs mt-2 inline-block">
                {conv.unread_count}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="w-2/3 flex flex-col">
        {currentTenant ? (
          <>
            <h3 className="text-xl font-semibold p-4 border-b border-gray-200 text-gray-800">
              Chat with {currentTenant.tenant_name}
            </h3>
            {error && (
              <div className="text-red-700 bg-red-100 p-3 rounded border border-red-200 m-4">{error}</div>
            )}
            <div className="flex-1 overflow-y-auto p-4">
              {hasNextPage && (
                <button
                  onClick={loadMore}
                  className="p-2 bg-teal-600 text-white rounded hover:bg-teal-700 mb-4 transition-colors"
                >
                  Load More
                </button>
              )}
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`mb-4 p-3 rounded-lg max-w-[70%] ${
                    msg.sender === localStorage.getItem('email')
                      ? 'bg-teal-100 ml-auto'
                      : 'bg-gray-100 mr-auto'
                  }`}
                >
                  <p className="text-sm text-gray-800">{msg.content}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {new Date(msg.sent_at).toLocaleString()}
                  </p>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
            <form onSubmit={handleSubmit} className="flex gap-2 p-4 border-t border-gray-200">
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 p-3 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <button
                type="submit"
                disabled={loading}
                className={`p-3 rounded ${
                  loading ? 'bg-gray-300 cursor-not-allowed' : 'bg-teal-600 hover:bg-teal-700 text-white'
                } transition-colors`}
              >
                Send
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-600">
            <p>Select a tenant to start chatting</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default LandlordMessages;