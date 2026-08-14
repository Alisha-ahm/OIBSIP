import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token automatically to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Global response error handling — normalize error messages, handle expired sessions
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token invalid/expired — clear stored session.
      // Consumers (AuthContext) decide whether to redirect.
      const isAuthRoute = error.config?.url?.includes('/auth/login') || error.config?.url?.includes('/auth/admin-login');
      if (!isAuthRoute) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
    const message =
      error.response?.data?.message ||
      (error.request && !error.response ? 'Network error. Please check your connection and try again.' : 'Something went wrong. Please try again.');
    return Promise.reject({ ...error, friendlyMessage: message });
  }
);

export default api;
