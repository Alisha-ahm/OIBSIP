import api from './api';

export const registerUser = (payload) => api.post('/auth/register', payload);
export const loginUser = (payload) => api.post('/auth/login', payload);
export const adminLogin = (payload) => api.post('/auth/admin-login', payload);
export const verifyEmail = (token) => api.get(`/auth/verify-email/${token}`);
export const resendVerification = (email) => api.post('/auth/resend-verification', { email });
export const forgotPassword = (email) => api.post('/auth/forgot-password', { email });
export const validateResetToken = (token) => api.get(`/auth/reset-password/${token}`);
export const resetPassword = (token, payload) => api.post(`/auth/reset-password/${token}`, payload);
export const getMe = () => api.get('/auth/me');
export const updateProfile = (payload) => api.put('/users/profile', payload);
