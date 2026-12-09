import { apiFetch } from './auth-api';

export type AdminMetrics = { totalAppointments: number; totalInternships: number };
export async function getAdminMetrics(signal?: AbortSignal): Promise<AdminMetrics> {
  const response = await apiFetch('/admin/metrics', { signal });
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object') throw new Error('Invalid metrics response.');
  const values = data as Partial<AdminMetrics>;
  if (![values.totalAppointments, values.totalInternships].every(n => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0))
    throw new Error('Invalid metrics response.');
  return { totalAppointments: values.totalAppointments!, totalInternships: values.totalInternships! };
}
