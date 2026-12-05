import { api } from './api';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
}

export async function getDashboardSummary(params = {}) {
  const { data } = await api.get('/dashboard/summary', { params: cleanParams(params) });
  return data;
}

export async function getDashboardTrends(params = {}) {
  const { data } = await api.get('/dashboard/trends', { params: cleanParams(params) });
  return data;
}

export async function getDashboardCategoryBreakdown(params = {}) {
  const { data } = await api.get('/dashboard/category-breakdown', {
    params: cleanParams(params),
  });
  return data;
}

export async function getRecentTransactions(limit = 6, currency) {
  const { data } = await api.get('/dashboard/recent-transactions', {
    params: cleanParams({ limit, currency }),
  });
  return data;
}
