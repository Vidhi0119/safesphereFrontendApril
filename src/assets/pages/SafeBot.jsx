import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, Shield, AlertTriangle, MessageCircle, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import { flushSync } from 'react-dom';
import { getToken } from '../../utils/auth';
import { sendSaveBotMessage } from '../../services/saveBotService';

const SafeBot = () => {
  const [messages, setMessages] = useState([
    {
      id: 1,
      type: 'bot',
      content: 'Hello! I\'m SafeBot, your AI safety assistant. How can I help you stay safe today?',
      timestamp: new Date()
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);
  const lastUserMessageIdRef = useRef(null);

  const quickActions = [
    { text: 'How do I stay safe right now?', icon: '💡' },
    { text: 'What should I do in an SOS situation?', icon: '🚨' },
    { text: 'Give me crime awareness tips', icon: '🛡️' },
    { text: 'How do I use the Emergency SOS feature?', icon: '📱' },
    { text: 'How can Safe Routes keep me safer?', icon: '🗺️' },
    { text: 'How do I report an incident in this app?', icon: '📝' }
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Ensure the user's prompt stays visible above long bot answers
  useEffect(() => {
    if (!messages.length) return;
    const last = messages[messages.length - 1];
    if (last.type !== 'bot') return;

    const id = lastUserMessageIdRef.current;
    if (!id) return;

    // Scroll to the last user message (top of the "turn")
    requestAnimationFrame(() => {
      const el = document.getElementById(`msg-${id}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [messages]);

  const handleSendMessage = async (overrideMessage) => {
    const text = (typeof overrideMessage === 'string' ? overrideMessage : inputMessage).trim();
    if (!text) return;

    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: text,
      timestamp: new Date()
    };

    // Force-render the user's message immediately before awaiting the bot response
    flushSync(() => {
      setMessages(prev => [...prev, userMessage]);
    });
    lastUserMessageIdRef.current = userMessage.id;
    const currentMessage = text;
    setInputMessage('');
    setIsTyping(true);

    try {
      const token = getToken();
      const reply = await sendSaveBotMessage(currentMessage, token);

      const botResponse = {
        id: Date.now() + 1,
        type: 'bot',
        content: reply,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, botResponse]);
    } catch (error) {
      console.error('Error talking to SaveBot:', error);
      toast.error(error.message || 'SafeBot is currently unavailable. Please try again later.');
    } finally {
      setIsTyping(false);
    }
  };

  const handleQuickAction = (action) => {
    setInputMessage(action.text);
    handleSendMessage(action.text);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">SafeBot AI Assistant</h1>
          <p className="text-gray-600">Your 24/7 AI safety companion for guidance and emergency support</p>
        </div>

        <div className="grid lg:grid-cols-4 gap-8">
          {/* Chat Interface */}
          <div className="lg:col-span-3">
            <div className="card h-[600px] flex flex-col">
              {/* Chat Header */}
              <div className="flex items-center space-x-3 p-4 border-b border-gray-200">
                <div className="w-10 h-10 bg-primary-600 rounded-full flex items-center justify-center">
                  <Bot className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">SafeBot</h3>
                  <p className="text-sm text-gray-500">AI Safety Assistant</p>
                </div>
                <div className="ml-auto flex items-center space-x-2">
                  <div className="w-2 h-2 bg-success-500 rounded-full"></div>
                  <span className="text-sm text-gray-500">Online</span>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    id={`msg-${message.id}`}
                    className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                        message.type === 'user'
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 text-gray-900'
                      } ${message.type === 'bot' ? 'max-h-80 overflow-y-auto' : ''}`}
                    >
                      <div className="whitespace-pre-line">{message.content}</div>
                      <div className={`text-xs mt-1 ${
                        message.type === 'user' ? 'text-blue-100' : 'text-gray-500'
                      }`}>
                        {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                ))}

                {isTyping && (
                  <div className="flex justify-start">
                    <div className="bg-gray-100 text-gray-900 px-4 py-2 rounded-lg">
                      <div className="flex items-center space-x-2">
                        <div className="flex space-x-1">
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                        </div>
                        <span className="text-sm text-gray-500">SafeBot is typing...</span>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Input Area */}
              <div className="p-4 border-t border-gray-200">
                <div className="flex space-x-2">
                  <textarea
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Type your message..."
                    className="flex-1 input-field resize-none"
                    rows={1}
                  />
                  <button
                    onClick={handleSendMessage}
                    disabled={!inputMessage.trim() || isTyping}
                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                  >
                    <Send className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* About SaveBot */}
            <div className="card">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">About SafeBot</h3>
              <p className="text-sm text-gray-600">
                SafeBot is your 24/7 virtual safety assistant. Ask questions about staying safe, what to do in an SOS
                situation, or how to use SafeSphere features like Emergency SOS, Safe Routes, and incident reporting.
              </p>
            </div>

            {/* Quick Actions */}
            <div className="card">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-2">
                {quickActions.map((action, index) => (
                  <button
                    key={index}
                    onClick={() => handleQuickAction(action)}
                    className="w-full text-left p-3 rounded-lg border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors duration-200"
                  >
                    <div className="flex items-center space-x-3">
                      <span className="text-xl">{action.icon}</span>
                      <span className="text-sm font-medium text-gray-700">{action.text}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Safety Status */}
            <div className="card bg-success-50 border-success-200">
              <h3 className="text-lg font-semibold text-success-900 mb-3">Safety Status</h3>
              <div className="space-y-3 text-sm text-success-700">
                <div className="flex items-center justify-between">
                  <span>Current Risk:</span>
                  <span className="font-medium">Low</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>AI Monitoring:</span>
                  <span className="font-medium">Active</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Location:</span>
                  <span className="font-medium">Secure</span>
                </div>
              </div>
            </div>

            {/* Emergency Quick Access */}
            <div className="card bg-danger-50 border-danger-200">
              <h3 className="text-lg font-semibold text-danger-900 mb-3">Emergency Access</h3>
              <div className="space-y-2">
                <button className="w-full btn-danger text-sm">
                  🚨 Emergency SOS
                </button>
                <button className="w-full btn-secondary text-sm">
                  📞 Call 911
                </button>
              </div>
            </div>

            {/* Chat Features */}
            <div className="card">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">SafeBot Features</h3>
              <div className="space-y-3 text-sm text-gray-600">
                <div className="flex items-center space-x-2">
                  <Shield className="w-4 h-4 text-primary-600" />
                  <span>24/7 Safety Monitoring</span>
                </div>
                <div className="flex items-center space-x-2">
                  <AlertTriangle className="w-4 h-4 text-warning-600" />
                  <span>Real-time Risk Assessment</span>
                </div>
                <div className="flex items-center space-x-2">
                  <MessageCircle className="w-4 h-4 text-success-600" />
                  <span>Instant Safety Guidance</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-gray-600" />
                  <span>Always Available</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SafeBot;
