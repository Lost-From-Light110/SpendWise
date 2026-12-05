import { api } from './api';

export async function previewCsvFile(file, { columnMapping = null, currency = 'INR', useAI = false } = {}) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('currency', currency);
  formData.append('useAI', String(Boolean(useAI)));
  if (columnMapping) {
    formData.append('columnMapping', JSON.stringify(columnMapping));
  }

  const { data } = await api.post('/import/preview', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function confirmCsvImport(transactions, skipDuplicates = true) {
  const { data } = await api.post('/import/confirm', {
    transactions,
    skipDuplicates,
  });
  return data;
}
