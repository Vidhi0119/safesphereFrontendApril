// API Configuration for Vite
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8001';

export const API_ENDPOINTS = {
  HEALTH: `${API_BASE_URL}/`,
  PREDICT_SAFETY: `${API_BASE_URL}/predict-safety`,
  FEEDBACK: `${API_BASE_URL}/feedback`,
  RETRAIN: `${API_BASE_URL}/retrain`,
};

export default API_BASE_URL;
