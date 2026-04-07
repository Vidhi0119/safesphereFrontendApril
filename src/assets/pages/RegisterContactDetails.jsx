import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Users, Phone, User, Heart, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import { getToken } from '../../utils/auth';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const INDIAN_MOBILE_REGEX = /^(?:\+91|0)?[6-9]\d{9}$/;

const RegisterContactDetails = () => {
  const [contacts, setContacts] = useState([
    { name: '', phone: '', relationship: '' },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const token = getToken();
    if (!token) {
      toast.error('Please complete registration or log in to continue');
      navigate('/register');
    }
  }, [navigate]);

  const handleChange = (index, field, value) => {
    const updated = contacts.map((c, i) => (i === index ? { ...c, [field]: value } : c));
    setContacts(updated);
  };

  const addContact = () => {
    setContacts([...contacts, { name: '', phone: '', relationship: '' }]);
  };

  const removeContact = (index) => {
    if (contacts.length === 1) return;
    setContacts(contacts.filter((_, i) => i !== index));
  };

  const submitContacts = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const token = getToken();
    if (!token) {
      toast.error('Session expired. Please log in again.');
      navigate('/login');
      return;
    }

    try {
      // Validate client-side minimal
      for (const c of contacts) {
        if (!c.name || !c.phone || !c.relationship) {
          throw new Error('Please fill all fields for each contact');
        }
        if (!INDIAN_MOBILE_REGEX.test(String(c.phone).trim())) {
          throw new Error('Please enter a valid Indian mobile number (e.g. +919876543210 or 9876543210)');
        }
      }

      // Submit each contact sequentially to the backend API
      for (const contact of contacts) {
        const res = await fetch(`${API_BASE}/api/users/emergency-contacts`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(contact),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.errors?.[0]?.message || data?.message || 'Failed to add contact');
        }
      }

      toast.success('Contacts saved. Account setup complete!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-3xl">
        <div className="flex justify-center">
          <div className="w-12 h-12 bg-primary-600 rounded-lg flex items-center justify-center">
            <Shield className="w-8 h-8 text-white" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-bold text-gray-900">Add Emergency Contacts</h2>
        <p className="mt-2 text-center text-sm text-gray-600">Provide contacts we can alert in emergencies</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-3xl">
        <form className="space-y-6 card" onSubmit={submitContacts}>
          {contacts.map((contact, index) => (
            <div key={index} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    className="input-field pl-10"
                    placeholder="Contact name"
                    value={contact.name}
                    onChange={(e) => handleChange(index, 'name', e.target.value)}
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Phone</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Phone className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="tel"
                    className="input-field pl-10"
                    placeholder="+919876543210"
                    value={contact.phone}
                    onChange={(e) => handleChange(index, 'phone', e.target.value)}
                    pattern="^(?:\+91|0)?[6-9]\d{9}$"
                    title="Enter a valid Indian mobile number (e.g. +919876543210 or 9876543210)"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Relationship</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Heart className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    className="input-field pl-10"
                    placeholder="Family / Friend"
                    value={contact.relationship}
                    onChange={(e) => handleChange(index, 'relationship', e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="sm:col-span-3 flex justify-end">
                {contacts.length > 1 && (
                  <button type="button" className="text-red-600 text-sm" onClick={() => removeContact(index)}>
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}

          <div className="flex items-center justify-between">
            <button type="button" className="btn-secondary" onClick={addContact}>
              <Users className="w-4 h-4 mr-2 inline" /> Add another contact
            </button>
            <div className="text-sm text-gray-600">
              <span>Step 2 of 2</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full btn-primary py-3 text-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Saving...' : 'Finish Setup'}
          </button>

          {/* Skip removed: emergency contacts are required to complete setup */}
        </form>
      </div>
    </div>
  );
};

export default RegisterContactDetails;


