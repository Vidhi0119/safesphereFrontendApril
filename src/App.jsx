import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Navbar from './components/Navbar';
import Home from './assets/pages/Home'
import Dashboard from './assets/pages/Dashboard';
import Login from './assets/pages/Login';
import Register from './assets/pages/Register';
import RegisterContactDetails from './assets/pages/RegisterContactDetails';
import SafeRoute from './assets/pages/SafeRoute';
import Emergency from './assets/pages/Emergency';
import Report from './assets/pages/Report';
import SafeBot from './assets/pages/SafeBot';
import Profile from './assets/pages/Profile';
import ProtectedRoute from './components/ProtectedRoute';

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <main className="pt-16">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/register/contact-details" element={<RegisterContactDetails />} />
            <Route path="/safe-route" element={<ProtectedRoute><SafeRoute /></ProtectedRoute>} />
            <Route path="/emergency" element={<ProtectedRoute><Emergency /></ProtectedRoute>} />
            <Route path="/report" element={<ProtectedRoute><Report /></ProtectedRoute>} />
            <Route path="/safebot" element={<ProtectedRoute><SafeBot /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          </Routes>
        </main>
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#363636',
              color: '#fff',
            },
          }}
        />
      </div>
    </Router>
  );
}

export default App;
