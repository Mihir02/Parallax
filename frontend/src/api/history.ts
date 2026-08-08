import { apiClient } from './client';

export interface HistorySummaryItem {
  id: string;
  created_at: string;
  endpoint_name: string;
  method: string;
  path: string;
  env_a_name: string;
  env_b_name: string;
  status_a: number;
  status_b: number;
  time_a_ms: number;
  time_b_ms: number;
  added_count: number;
  removed_count: number;
  modified_count: number;
  structural_count: number;
}

export async function fetchHistory(): Promise<HistorySummaryItem[]> {
  const { data } = await apiClient.get<HistorySummaryItem[]>('/api/history');
  return data;
}
