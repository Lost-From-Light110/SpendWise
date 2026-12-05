import { api } from './api';

export async function getTransactions(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const { data } = await api.get('/transactions', { params: cleanParams });
  return data;
}

export async function createTransaction(payload) {
  const { data } = await api.post('/transactions', payload);
  return data;
}

export async function updateTransaction(id, payload) {
  const { data } = await api.put(`/transactions/${id}`, payload);
  return data;
}

export async function deleteTransaction(id) {
  const { data } = await api.delete(`/transactions/${id}`);
  return data;
}

export async function getCategories() {
  const { data } = await api.get('/categories');
  return data;
}

export async function addCustomCategory(payload) {
  const { data } = await api.post('/categories', payload);
  return data;
}

export async function deleteCustomCategory(payload) {
  const { data } = await api.delete('/categories', { data: payload });
  return data;
}
