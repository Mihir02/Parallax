import axios from 'axios';
import { DiffNode } from '../types/diff';
import {
  CompareRequestsResponse,
  ExecuteRequestResponse,
  RequestSpec,
} from '../types/request';
import { EnvironmentEntity, UpsertEnvironmentPayload } from '../types/environment';
import { Collection } from '../types/collection';

/**
 * Same-origin by default so the Vite dev proxy handles it; VITE_API_BASE_URL
 * overrides for a separately hosted backend.
 */
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '',
  headers: { 'Content-Type': 'application/json' },
});

/** Turn an axios failure into the message the backend actually sent, if any. */
export function describeError(err: any, fallback: string): string {
  const data = err?.response?.data;
  if (typeof data === 'string' && data.trim()) return data;
  if (data?.error) return String(data.error);
  if (err?.message) return String(err.message);
  return fallback;
}

/* ------------------------------------------------------------------ diff */

export interface DiffComparePayload {
  left: any;
  right: any;
  overrides?: Record<string, string>;
  left_label?: string;
  right_label?: string;
  /** Editor text preserved verbatim for History restore. */
  left_raw?: string;
  right_raw?: string;
  save_to_history?: boolean;
}

export interface DiffCompareResponse {
  diff_tree: DiffNode;
  history_id?: string;
}

export async function compareDiff(payload: DiffComparePayload): Promise<DiffCompareResponse> {
  const { data } = await apiClient.post<DiffCompareResponse>('/api/diff/compare', payload);
  return data;
}

/* -------------------------------------------------------- request execution */

export type RequestSource = 'editor' | 'multi_window';

export async function executeRequest(
  request: RequestSpec,
  source: RequestSource = 'editor',
  /** false = skip the local SQLite request log (cloud mode logs to Supabase). */
  log = true
): Promise<ExecuteRequestResponse> {
  const { data } = await apiClient.post<ExecuteRequestResponse>('/api/request/execute', {
    request,
    source,
    log,
  });
  return data;
}

export interface CompareRequestsPayload {
  left: RequestSpec;
  right: RequestSpec;
  left_label?: string;
  right_label?: string;
  overrides?: Record<string, string>;
  save_to_history?: boolean;
}

export async function compareRequests(
  payload: CompareRequestsPayload
): Promise<CompareRequestsResponse> {
  const { data } = await apiClient.post<CompareRequestsResponse>(
    '/api/compare/requests',
    payload
  );
  return data;
}

/* ---------------------------------------------------------- environments */

export async function getEnvironments(): Promise<EnvironmentEntity[]> {
  const { data } = await apiClient.get<EnvironmentEntity[]>('/api/environments');
  return data;
}

export async function createEnvironment(
  payload: UpsertEnvironmentPayload
): Promise<EnvironmentEntity> {
  const { data } = await apiClient.post<EnvironmentEntity>('/api/environments', payload);
  return data;
}

export async function updateEnvironment(
  id: string,
  payload: UpsertEnvironmentPayload
): Promise<EnvironmentEntity> {
  const { data } = await apiClient.put<EnvironmentEntity>(`/api/environments/${id}`, payload);
  return data;
}

export async function importEnvironment(content: string): Promise<EnvironmentEntity> {
  const { data } = await apiClient.post<EnvironmentEntity>('/api/environments/import', {
    content,
  });
  return data;
}

export async function deleteEnvironment(id: string): Promise<void> {
  await apiClient.delete(`/api/environments/${id}`);
}

/* ----------------------------------------------------------- collections */

export async function getCollections(): Promise<Collection[]> {
  const { data } = await apiClient.get<Collection[]>('/api/collections');
  return data;
}

export async function importCollection(content: string): Promise<Collection> {
  const { data } = await apiClient.post<Collection>('/api/collections/import', { content });
  return data;
}

export async function createCollection(name: string): Promise<Collection> {
  const { data } = await apiClient.post<Collection>('/api/collections', { name });
  return data;
}

export async function updateCollection(collection: Collection): Promise<Collection> {
  const { data } = await apiClient.put<Collection>(
    `/api/collections/${collection.id}`,
    collection
  );
  return data;
}

export async function deleteCollection(id: string): Promise<void> {
  await apiClient.delete(`/api/collections/${id}`);
}

/* ------------------------------------------------------- request history */

export interface RequestHistorySummary {
  id: string;
  created_at: string;
  method: string;
  url: string;
  status: number;
  status_text: string;
  time_ms: number;
  size_bytes: number;
  env_name: string;
  source: string;
  error: string | null;
  response_truncated: boolean;
}

export interface RequestHistoryEntry extends RequestHistorySummary {
  env_id: string;
  content_type: string;
  request_json: string;
  response_body: string;
  response_headers_json: string;
}

export async function getRequestHistory(limit = 200): Promise<RequestHistorySummary[]> {
  const { data } = await apiClient.get<RequestHistorySummary[]>('/api/request-history', {
    params: { limit },
  });
  return data;
}

export async function getRequestHistoryEntry(id: string): Promise<RequestHistoryEntry> {
  const { data } = await apiClient.get<RequestHistoryEntry>(`/api/request-history/${id}`);
  return data;
}

export async function deleteRequestHistoryEntry(id: string): Promise<void> {
  await apiClient.delete(`/api/request-history/${id}`);
}

/* -------------------------------------------------------------- history */

export interface HistoryItem {
  id: string;
  created_at: string;
  comparison_type: 'JSON Compare' | 'API Compare' | string;
  source: 'User Input' | 'API Response' | string;
  endpoint_name: string;
  method: string;
  path: string;
  left_label: string;
  right_label: string;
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
  left_json: string;
  right_json: string;
  array_strategy: string;
  overrides_json: string;
  left_request_json: string;
  right_request_json: string;
}

export async function getHistory(): Promise<HistoryItem[]> {
  const { data } = await apiClient.get<HistoryItem[]>('/api/history');
  return data;
}

export async function getHistoryItem(id: string): Promise<HistoryItem> {
  const { data } = await apiClient.get<HistoryItem>(`/api/history/${id}`);
  return data;
}

export async function deleteHistoryItem(id: string): Promise<void> {
  await apiClient.delete(`/api/history/${id}`);
}

/** Overrides are stored as a JSON string; tolerate legacy/empty values. */
export function parseOverrides(raw: string | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}
