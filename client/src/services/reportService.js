import { api } from './api';

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
}

export async function getMonthlyReport(params = {}) {
  const { data } = await api.get('/reports/monthly', { params: cleanParams(params) });
  return data;
}

export async function getCategoriesReport(params = {}) {
  const { data } = await api.get('/reports/categories', { params: cleanParams(params) });
  return data;
}

export async function getComparisonReport(params = {}) {
  const { data } = await api.get('/reports/comparison', { params: cleanParams(params) });
  return data;
}

export async function downloadReportExport({ format = 'csv', type = 'transactions', ...rest }) {
  const response = await api.get('/reports/export', {
    params: cleanParams({ format, type, ...rest }),
    responseType: 'blob',
  });

  const contentDisposition = response.headers['content-disposition'] || '';
  const match = contentDisposition.match(/filename="([^"]+)"/i);
  const filename =
    match?.[1] ||
    `spendwise-${format === 'pdf' ? 'report' : type}.${format}`;

  const blobUrl = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
}
