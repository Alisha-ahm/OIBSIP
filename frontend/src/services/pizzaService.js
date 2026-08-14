import api from './api';

export const getPizzas = () => api.get('/pizzas');
export const getPizza = (id) => api.get(`/pizzas/${id}`);
export const getBuilderOptions = () => api.get('/pizzas/builder-options');

// Admin catalog management
export const createPizza = (payload) => api.post('/pizzas', payload);
export const updatePizza = (id, payload) => api.put(`/pizzas/${id}`, payload);
export const deletePizza = (id) => api.delete(`/pizzas/${id}`);
