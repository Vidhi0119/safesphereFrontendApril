const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export const sendSaveBotMessage = async (message, token) => {
  const res = await fetch(`${API_BASE}/api/savebot/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ message }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data?.message || 'SafeBot is currently unavailable');
  }

  return data.data?.reply || 'Sorry, I could not process your request right now.';
};


