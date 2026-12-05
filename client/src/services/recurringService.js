import { api } from './api';

export async function getRecurringExpenses(currency) {
  const { data } = await api.get('/recurring', { params: currency ? { currency } : {} });
  return data;
}

export async function createRecurringExpense(payload) {
  const { data } = await api.post('/recurring', payload);
  return data;
}

export async function updateRecurringExpense(id, payload) {
  const { data } = await api.put(`/recurring/${id}`, payload);
  return data;
}

export async function deleteRecurringExpense(id) {
  const { data } = await api.delete(`/recurring/${id}`);
  return data;
}
