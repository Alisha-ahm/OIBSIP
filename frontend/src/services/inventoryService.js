import api from './api';

export const getInventory = (type) => api.get('/inventory', { params: type ? { type } : {} });
export const updateInventoryItem = (id, payload) => api.put(`/inventory/${id}`, payload);
export const createInventoryItem = (payload) => api.post('/inventory', payload);
export const deleteInventoryItem = (id) => api.delete(`/inventory/${id}`);
export const triggerLowStockCheck = () => api.post('/inventory/check-low-stock');
