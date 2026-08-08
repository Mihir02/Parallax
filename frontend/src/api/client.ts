import axios from 'axios';

export const apiClient = axios.create({
  baseURL: 'http://127.0.0.1:8787',
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface ProxyExecutePayload {
  url: string;
  method: string;
  headers?: Record<string, string>;
  body?: string;
}

export interface ProxyResponseData {
  status: number;
  statusText: string;
  time: number;
  size: number;
  contentType: string;
  body: string;
  error?: string;
}

import { DiffNode } from '../types/diff';

export interface DiffComparePayload {
  left: any;
  right: any;
  overrides?: Record<string, string>;
}

export interface DiffCompareResponse {
  diff_tree: DiffNode;
}

export async function executeProxy(payload: ProxyExecutePayload): Promise<ProxyResponseData> {
  try {
    const { data } = await apiClient.post<ProxyResponseData>('/api/proxy/execute', payload);
    return data;
  } catch (err: any) {
    return {
      status: 500,
      statusText: 'Proxy Request Failed',
      time: 0,
      size: 0,
      contentType: 'application/json',
      body: '',
      error: err.message || 'Failed to connect to local Rust proxy server.',
    };
  }
}

export async function compareDiff(payload: DiffComparePayload): Promise<DiffCompareResponse | null> {
  try {
    const { data } = await apiClient.post<DiffCompareResponse>('/api/diff/compare', payload);
    return data;
  } catch (err: any) {
    console.error('Failed to compare diff:', err);
    return null;
  }
}

export async function getEnvironments(): Promise<any[]> {
  try {
    const { data } = await apiClient.get<any[]>('/api/environments');
    return data;
  } catch (err) {
    return [];
  }
}

export async function createEnvironment(env: { name: string; base_url: string; variables: Record<string, string> }): Promise<any> {
  try {
    const { data } = await apiClient.post('/api/environments', env);
    return data;
  } catch (err) {
    return null;
  }
}

export interface HistoryItem {
  id: string;
  created_at: string;
  comparison_type: string;
  source: string;
  endpoint_name?: string;
  method?: string;
  path?: string;
  left_label: string;
  right_label: string;
  env_a_name?: string;
  env_b_name?: string;
  status_a?: number;
  status_b?: number;
  time_a_ms?: number;
  time_b_ms?: number;
  added_count: number;
  removed_count: number;
  modified_count: number;
  structural_count: number;
  left_json?: string;
  right_json?: string;
  array_strategy?: string;
}

export async function getHistory(): Promise<HistoryItem[]> {
  try {
    const { data } = await apiClient.get<HistoryItem[]>('/api/history');
    return data;
  } catch (err) {
    return [];
  }
}

export async function createHistoryItem(item: Partial<HistoryItem>): Promise<HistoryItem | null> {
  try {
    const { data } = await apiClient.post<HistoryItem>('/api/history', item);
    return data;
  } catch (err) {
    console.error('Failed to save history item:', err);
    return null;
  }
}
