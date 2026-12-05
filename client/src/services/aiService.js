import { api } from './api';

export async function generateAIInsights({ period = 'current_month', currency } = {}) {
  const { data } = await api.post('/ai/insights', { period, currency });
  return data;
}

export async function getAIInsightsHistory() {
  const { data } = await api.get('/ai/insights/history');
  return data;
}

export async function askFinanceAssistant({ question, period = 'current_month', currency }) {
  const { data } = await api.post('/ai/ask', { question, period, currency });
  return data;
}
