import { api } from './api';

export async function getBudgets({ month, year, currency } = {}) {
  const { data } = await api.get('/budgets', { params: { month, year, currency } });
  return data;
}

export async function createBudget(payload) {
  const { data } = await api.post('/budgets', payload);
  return data;
}

export async function updateBudget(id, payload) {
  const { data } = await api.put(`/budgets/${id}`, payload);
  return data;
}

export async function deleteBudget(id) {
  const { data } = await api.delete(`/budgets/${id}`);
  return data;
}

export async function getGoals(currency) {
  const { data } = await api.get('/goals', { params: currency ? { currency } : {} });
  return data;
}

export async function createGoal(payload) {
  const { data } = await api.post('/goals', payload);
  return data;
}

export async function updateGoal(id, payload) {
  const { data } = await api.put(`/goals/${id}`, payload);
  return data;
}

export async function deleteGoal(id) {
  const { data } = await api.delete(`/goals/${id}`);
  return data;
}
