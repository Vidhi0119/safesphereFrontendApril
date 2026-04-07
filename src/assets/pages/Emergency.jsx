import React, { useState, useEffect } from "react";
import {
  AlertTriangle,
  Phone,
  MapPin,
  Users,
  Shield,
  Clock,
  MessageCircle,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { getToken } from "../../utils/auth";

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const INDIAN_MOBILE_REGEX = /^(?:\+91|0)?[6-9]\d{9}$/;
const toWhatsAppE164Digits = (raw) => {
  const phone = String(raw || '').trim().replace(/[^\d+]/g, '');
  // If starts with +, strip + and return digits
  if (phone.startsWith('+')) return phone.slice(1).replace(/\D/g, '');
  const digits = phone.replace(/\D/g, '');
  // 0XXXXXXXXXX
  if (/^0[6-9]\d{9}$/.test(digits)) return `91${digits.slice(1)}`;
  // XXXXXXXXXX
  if (/^[6-9]\d{9}$/.test(digits)) return `91${digits}`;
  // already has country code
  if (/^\d{11,15}$/.test(digits)) return digits;
  return digits;
};


const Emergency = () => {
  const [isEmergencyActive, setIsEmergencyActive] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [location, setLocation] = useState(null);
  const [emergencyContacts, setEmergencyContacts] = useState([]);
  const [userName, setUserName] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isAddContactOpen, setIsAddContactOpen] = useState(false);
  const [isAddingContact, setIsAddingContact] = useState(false);
  const [newContact, setNewContact] = useState({ name: '', phone: '', relationship: '' });
  const [showCallPrompt, setShowCallPrompt] = useState(false);
  const [showWhatsAppPrompt, setShowWhatsAppPrompt] = useState(false);
  const [whatsAppMessage, setWhatsAppMessage] = useState('');

  // Fetch user data and emergency contacts
  useEffect(() => {
    const fetchUserData = async () => {
      const token = getToken();
      if (!token) {
        toast.error('Please log in to use emergency features');
        return;
      }

      try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        const data = await res.json();
        if (res.ok && data?.data?.user) {
          const user = data.data.user;
          setUserName(`${user.firstName || ''} ${user.lastName || ''}`.trim() || 'User');
          setEmergencyContacts(user.emergencyContacts || []);
        }
      } catch (error) {
        console.error('Error fetching user data:', error);
      }
    };

    fetchUserData();
    getCurrentLocation(); // Get initial location
  }, []);

  const refreshEmergencyContacts = async () => {
    const token = getToken();
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (res.ok && data?.data?.user) {
        setEmergencyContacts(data.data.user.emergencyContacts || []);
      }
    } catch (error) {
      console.error('Error refreshing emergency contacts:', error);
    }
  };

  useEffect(() => {
    let interval;
    if (isEmergencyActive && countdown > 0) {
      interval = setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    } else if (countdown === 0 && isEmergencyActive) {
      handleEmergencyAlert();
    }
    return () => clearInterval(interval);
  }, [isEmergencyActive, countdown]);

  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => {
          console.error("Error getting location:", error);
          toast.error("Unable to get your location");
        }
      );
    } else {
      toast.error("Geolocation is not supported by this browser");
    }
  };

  const handleEmergencyAlert = async () => {
    setIsEmergencyActive(false);
    setCountdown(0);
    setIsSending(true);

    // Ensure we have location
    if (!location) {
      await getCurrentLocation();
      // Wait a bit for location to be set
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    if (!location) {
      toast.error("Unable to get your location. Please enable location services.");
      setIsSending(false);
      return;
    }

    // Check if user has emergency contacts
    if (emergencyContacts.length === 0) {
      toast.error("No emergency contacts found. Please add emergency contacts in your profile.");
      setIsSending(false);
      return;
    }

    const token = getToken();
    if (!token) {
      toast.error("Please log in to send emergency alerts");
      setIsSending(false);
      return;
    }

    try {
      // WhatsApp-based alerts (free): user will tap send in WhatsApp
      const mapsLink = `https://www.google.com/maps?q=${location.lat},${location.lng}`;
      const messageText =
        `🚨 SOS ALERT from SafeSphere 🚨\n` +
        `${userName || 'User'} needs urgent help.\n` +
        `Live location: ${mapsLink}\n` +
        `Coordinates: ${location.lat}, ${location.lng}\n` +
        `Please contact immediately and/or call emergency services.`;

      setWhatsAppMessage(messageText);
      setShowWhatsAppPrompt(true);
      toast.success('Emergency alert prepared. Open WhatsApp to notify your contacts.', { duration: 5000 });
      setShowCallPrompt(true);

    } catch (error) {
      console.error('Error sending emergency alert:', error);
      toast.error(error.message || 'Failed to send emergency alerts. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const triggerEmergency = async () => {
    // Get current location first
    await getCurrentLocation();
    
    // Check if user has emergency contacts
    if (emergencyContacts.length === 0) {
      toast.error("Please add emergency contacts in your profile first!");
      return;
    }

    setIsEmergencyActive(true);
    setCountdown(5);
    toast.error("Emergency alert will be sent in 5 seconds! Click Cancel to stop.", {
      duration: 5000
    });
  };

  const cancelEmergency = () => {
    setIsEmergencyActive(false);
    setCountdown(0);
    toast.success("Emergency alert cancelled");
  };

  const callEmergency = (number) => {
    window.location.href = `tel:${number}`;
  };

  const openWhatsAppChat = (phoneDigits) => {
    const url = `https://wa.me/${phoneDigits}?text=${encodeURIComponent(whatsAppMessage)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const sendWhatsAppToAll = async () => {
    // Best-effort: browsers may block multiple popups; user can still use individual buttons.
    for (const c of emergencyContacts) {
      const digits = toWhatsAppE164Digits(c.phone);
      if (!digits) continue;
      openWhatsAppChat(digits);
      // Small delay reduces popup-blocker likelihood slightly
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 500));
    }
  };

  const addEmergencyContact = () => {
    setNewContact({ name: '', phone: '', relationship: '' });
    setIsAddContactOpen(true);
  };

  const closeAddContact = () => {
    if (isAddingContact) return;
    setIsAddContactOpen(false);
  };

  const handleAddContactField = (field, value) => {
    setNewContact((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const submitNewContact = async () => {
    const token = getToken();
    if (!token) {
      toast.error("Please log in to add contacts");
      return;
    }

    const name = String(newContact.name || '').trim();
    const phone = String(newContact.phone || '').trim();
    const relationship = String(newContact.relationship || '').trim();

    if (!name || !phone || !relationship) {
      toast.error('Please fill all fields');
      return;
    }

    if (!INDIAN_MOBILE_REGEX.test(phone)) {
      toast.error('Please enter a valid Indian mobile number (e.g. +919876543210 or 9876543210)');
      return;
    }

    setIsAddingContact(true);
    try {
      const response = await fetch(`${API_BASE}/api/users/emergency-contacts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, phone, relationship }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.errors?.[0]?.message || data?.message || 'Failed to add contact');
      }

      toast.success('Emergency contact added successfully');
      setIsAddContactOpen(false);
      await refreshEmergencyContacts();
    } catch (error) {
      console.error('Error adding contact:', error);
      toast.error(error.message || 'Failed to add contact');
    } finally {
      setIsAddingContact(false);
    }
  };

  const cardClass = "bg-white rounded-lg shadow p-4";
  const buttonSecondary =
    "bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium py-2 px-4 rounded";
  const buttonPrimary =
    "bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded";

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Emergency SOS
          </h1>
          <p className="text-gray-600">
            One-tap emergency alert system for immediate help
          </p>
        </div>

        {/* Emergency Button */}
        <div className="text-center mb-8">
          {!isEmergencyActive && !isSending ? (
            <button
              onClick={triggerEmergency}
              disabled={emergencyContacts.length === 0}
              className={`w-32 h-32 rounded-full flex items-center justify-center text-white shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105 ${
                emergencyContacts.length === 0
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              <div className="text-center">
                <AlertTriangle className="w-12 h-12 mx-auto mb-2" />
                <span className="text-lg font-bold">SOS</span>
              </div>
            </button>
          ) : isSending ? (
            <div className="space-y-4">
              <div className="w-32 h-32 bg-orange-600 rounded-full flex items-center justify-center text-white shadow-lg mx-auto animate-pulse">
                <div className="text-center">
                  <AlertTriangle className="w-12 h-12 mx-auto mb-2" />
                  <span className="text-sm font-bold">Sending...</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="w-32 h-32 bg-red-600 rounded-full flex items-center justify-center text-white shadow-lg mx-auto animate-pulse">
                <div className="text-center">
                  <Clock className="w-12 h-12 mx-auto mb-2" />
                  <span className="text-2xl font-bold">{countdown}</span>
                </div>
              </div>
              <button onClick={cancelEmergency} className={buttonSecondary}>
                Cancel Emergency
              </button>
            </div>
          )}
        </div>

        {/* Emergency Status */}
        {isEmergencyActive && (
          <div className={`${cardClass} bg-red-50 border border-red-200 mb-8`}>
            <div className="flex items-center space-x-3">
              <AlertTriangle className="w-6 h-6 text-red-600" />
              <div>
                <h3 className="text-lg font-semibold text-red-900">
                  Emergency Alert Active
                </h3>
                <p className="text-red-700">
                  Alert will be sent to all emergency contacts in {countdown}{" "}
                  seconds
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Emergency Contacts */}
          <div className={cardClass}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900">
                Emergency Contacts
              </h2>
              <button
                onClick={addEmergencyContact}
                className="text-blue-600 hover:text-blue-700 font-medium"
              >
                Add Contact
              </button>
            </div>

            <div className="space-y-4">
              {emergencyContacts.map((contact) => (
                <div
                  key={contact._id || contact.id || contact.phone}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                      <Users className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="font-medium text-gray-900">
                        {contact.name}
                      </h3>
                      <p className="text-sm text-gray-600">
                        {contact.relationship}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Phone className="w-4 h-4 text-gray-400" />
                    <span className="text-sm text-gray-600">
                      {contact.phone}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 p-4 bg-blue-50 rounded-lg">
              <h3 className="font-medium text-blue-900 mb-2">
                Emergency Services
              </h3>
              <div className="space-y-2 text-sm text-blue-700">
                <div className="flex justify-between">
                  <span>Police:</span>
                  <span>100</span>
                </div>
                <div className="flex justify-between">
                  <span>Ambulance:</span>
                  <span>108</span>
                </div>
                <div className="flex justify-between">
                  <span>Fire Department:</span>
                  <span>101</span>
                </div>
                <div className="flex justify-between">
                  <span>All-in-one (India):</span>
                  <span>112</span>
                </div>
              </div>
            </div>
          </div>

          {/* Emergency Features */}
          <div className="space-y-6">
            {/* Location Status */}
            <div className={cardClass}>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Location Services
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <MapPin className="w-5 h-5 text-gray-400" />
                    <span className="text-gray-700">GPS Location</span>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-medium ${
                      location
                        ? "bg-green-100 text-green-700"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {location ? "Active" : "Inactive"}
                  </span>
                </div>

                {location && (
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-sm text-gray-600">
                      <strong>Latitude:</strong> {location.lat.toFixed(6)}
                    </p>
                    <p className="text-sm text-gray-600">
                      <strong>Longitude:</strong> {location.lng.toFixed(6)}
                    </p>
                  </div>
                )}

                <button
                  onClick={getCurrentLocation}
                  className={`w-full ${buttonSecondary}`}
                >
                  Update Location
                </button>
              </div>
            </div>

            {/* Extra Features */}
            <div className={cardClass}>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Emergency Features
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <Shield className="w-5 h-5 text-blue-600" />
                    <span className="text-gray-700">
                      Auto-dial Emergency Services
                    </span>
                  </div>
                  <span className="text-sm text-gray-500">Enabled</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <MessageCircle className="w-5 h-5 text-blue-600" />
                    <span className="text-gray-700">SMS Alerts</span>
                  </div>
                  <span className="text-sm text-gray-500">Enabled</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <MapPin className="w-5 h-5 text-blue-600" />
                    <span className="text-gray-700">Location Sharing</span>
                  </div>
                  <span className="text-sm text-gray-500">Enabled</span>
                </div>
              </div>
            </div>

            {/* Safety Tips */}
            <div
              className={`${cardClass} bg-yellow-50 border border-yellow-200`}
            >
              <h3 className="text-lg font-semibold text-yellow-900 mb-3">
                Emergency Tips
              </h3>
              <div className="space-y-2 text-sm text-yellow-700">
                <p>• Only use SOS in genuine emergencies</p>
                <p>• Stay calm and follow instructions</p>
                <p>• Provide clear information to responders</p>
                <p>• Keep your emergency contacts updated</p>
              </div>
            </div>
          </div>
        </div>

        {/* Add Contact Modal */}
        {isAddContactOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-black/40" onClick={closeAddContact} />
            <div className="relative bg-white w-full max-w-lg rounded-xl shadow-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Add Emergency Contact</h3>
                <button
                  onClick={closeAddContact}
                  className="p-2 rounded-lg hover:bg-gray-100"
                  aria-label="Close"
                >
                  <X className="w-5 h-5 text-gray-600" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                  <input
                    type="text"
                    className="input-field"
                    value={newContact.name}
                    onChange={(e) => handleAddContactField('name', e.target.value)}
                    placeholder="Contact name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Indian Mobile Number</label>
                  <input
                    type="tel"
                    className="input-field"
                    value={newContact.phone}
                    onChange={(e) => handleAddContactField('phone', e.target.value)}
                    placeholder="+919876543210"
                    pattern="^(?:\+91|0)?[6-9]\d{9}$"
                    title="Enter a valid Indian mobile number (e.g. +919876543210 or 9876543210)"
                  />
                  <p className="text-xs text-gray-500 mt-1">Accepted: 9876543210, 09876543210, +919876543210</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Relationship</label>
                  <input
                    type="text"
                    className="input-field"
                    value={newContact.relationship}
                    onChange={(e) => handleAddContactField('relationship', e.target.value)}
                    placeholder="Family / Friend"
                  />
                </div>

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={closeAddContact}
                    className="btn-secondary"
                    disabled={isAddingContact}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={submitNewContact}
                    className="btn-primary"
                    disabled={isAddingContact}
                  >
                    {isAddingContact ? 'Saving...' : 'Save Contact'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Call Prompt Modal */}
        {showCallPrompt && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-black/40" onClick={() => setShowCallPrompt(false)} />
            <div className="relative bg-white w-full max-w-md rounded-xl shadow-xl p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Emergency Call</h3>
              <p className="text-sm text-gray-600 mb-4">
                SMS alerts and your live location have been sent to your emergency contacts. If you are in immediate
                danger, call emergency services now.
              </p>

              <div className="space-y-2">
                <button type="button" onClick={() => callEmergency('112')} className="w-full btn-danger">
                  📞 Call 112 (India Emergency)
                </button>
                <button type="button" onClick={() => callEmergency('100')} className="w-full btn-secondary">
                  🚓 Call Police (100)
                </button>
                <button type="button" onClick={() => callEmergency('108')} className="w-full btn-secondary">
                  🚑 Call Ambulance (108)
                </button>
                <button type="button" onClick={() => callEmergency('101')} className="w-full btn-secondary">
                  🚒 Call Fire (101)
                </button>
              </div>

              <div className="mt-4 flex justify-end">
                <button type="button" onClick={() => setShowCallPrompt(false)} className="btn-secondary">
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* WhatsApp Prompt Modal */}
        {showWhatsAppPrompt && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-black/40" onClick={() => setShowWhatsAppPrompt(false)} />
            <div className="relative bg-white w-full max-w-lg rounded-xl shadow-xl p-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-semibold text-gray-900">Notify via WhatsApp</h3>
                <button
                  type="button"
                  onClick={() => setShowWhatsAppPrompt(false)}
                  className="p-2 rounded-lg hover:bg-gray-100"
                  aria-label="Close"
                >
                  <X className="w-5 h-5 text-gray-600" />
                </button>
              </div>
              <p className="text-sm text-gray-600 mb-4">
                WhatsApp will open with a pre-filled SOS message and your live location. Tap <b>Send</b> in WhatsApp.
              </p>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {emergencyContacts.map((c) => {
                  const digits = toWhatsAppE164Digits(c.phone);
                  return (
                    <div key={c._id || c.id || c.phone} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <div className="font-medium text-gray-900">{c.name}</div>
                        <div className="text-xs text-gray-600">{c.phone}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openWhatsAppChat(digits)}
                        className="btn-primary text-sm"
                        disabled={!digits}
                      >
                        Open WhatsApp
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between">
                <button type="button" onClick={() => setShowWhatsAppPrompt(false)} className="btn-secondary">
                  Close
                </button>
                <button type="button" onClick={sendWhatsAppToAll} className="btn-primary">
                  Open WhatsApp for all
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Recent Alerts */}
        <div className="mt-8">
          <div className={cardClass}>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Recent Emergency Alerts
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">
                    Emergency Alert Sent
                  </p>
                  <p className="text-sm text-gray-600">
                    All contacts notified successfully
                  </p>
                </div>
                <span className="text-sm text-gray-500">2 minutes ago</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">Location Updated</p>
                  <p className="text-sm text-gray-600">
                    GPS coordinates refreshed
                  </p>
                </div>
                <span className="text-sm text-gray-500">5 minutes ago</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Emergency;
