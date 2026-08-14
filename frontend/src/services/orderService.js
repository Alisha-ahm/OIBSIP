import api from './api';

export const createPaymentOrder = (payload) => api.post('/orders/create-payment', payload);
export const verifyPayment = (payload) => api.post('/orders/verify-payment', payload);
export const markPaymentFailed = (orderId) => api.post('/orders/payment-failed', { orderId });
export const getMyOrders = () => api.get('/orders/my-orders');
export const getOrder = (id) => api.get(`/orders/${id}`);

// Admin
export const getAllOrders = (status) => api.get('/orders', { params: status ? { status } : {} });
export const updateOrderStatus = (id, status) => api.patch(`/orders/${id}/status`, { status });
