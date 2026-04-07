import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { isAuthenticated } from '../utils/auth';

const ProtectedRoute = ({ children }) => {
  const location = useLocation();

  if (!isAuthenticated()) {
    toast.error('Please register or log in to continue');
    return <Navigate to="/register" replace state={{ from: location }} />;
  }

  return children;
};

export default ProtectedRoute;


