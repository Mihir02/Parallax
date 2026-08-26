/**
 * Data facade: every store/view reads and writes through here. Signed out (or
 * with cloud unconfigured) it talks to the local Rust backend's SQLite exactly
 * as before; signed in with an active team it targets Supabase, scoped to that
 * team and enforced by RLS.
 */
import {
  HistoryItem,
  RequestHistoryEntry,
  RequestHistorySummary,
  apiClient,
  createCollection as apiCreateCollection,
  createEnvironment as apiCreateEnvironment,
  deleteCollection as apiDeleteCollection,
  deleteEnvironment as apiDeleteEnvironment,
  deleteHistoryItem as apiDeleteHistoryItem,
  deleteRequestHistoryEntry as apiDeleteRequestHistoryEntry,
  getCollections as apiGetCollections,
  getEnvironments as apiGetEnvironments,
  getHistory as apiGetHistory,
  getRequestHistory as apiGetRequestHistory,
  getRequestHistoryEntry as apiGetRequestHistoryEntry,
  importCollection as apiImportCollection,
  importEnvironment as apiImportEnvironment,
  updateCollection as apiUpdateCollection,
  updateEnvironment as apiUpdateEnvironment,
} from './client';
import { Collection } from '../types/collection';
import { EnvironmentEntity, UpsertEnvironmentPayload } from '../types/environment';
import { requireSupabase } from '../lib/supabase';
import { cloudModeActive, useTeamStore } from '../stores/useTeamStore';

export const isCloudMode = cloudModeActive;

function teamId(): string {
  const id = useTeamStore.getState().activeTeamId;
  if (!id) throw new Error('No active team selected.');
  return id;
}

const BODY_CAP = 512 * 1024;
const capBody = (body: string) =>
  body.length > BODY_CAP ? { body: body.slice(0, BODY_CAP), truncated: true } : { body, truncated: false };

/** Mirror of the backend's history strategy label, for cloud-side inserts. */
export function strategyLabel(overrides: Record<string, string>): string {
  const manual = Array.from(
    new Set(Object.values(overrides).filter((v) => v !== '__auto__'))
  ).sort();
  if (manual.length === 0) return 'Auto';
  const describe = (v: string) =>
    v === '__position__' ? 'Position' : v === '__similarity__' ? 'Structural' : `Key: ${v}`;
  return manual.length === 1 ? describe(manual[0]) : `Mixed (${manual.length})`;
}

/* ------------------------------------------------------------ collections */

export async function listCollections(): Promise<Collection[]> {
  if (!isCloudMode()) return apiGetCollections();
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('collections')
    .select('id, name, data')
    .eq('team_id', teamId())
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id,
    name: r.name,
    endpoints: r.data?.endpoints ?? [],
    vars: r.data?.vars ?? {},
  }));
}

export async function createCollectionNamed(name: string): Promise<Collection> {
  if (!isCloudMode()) return apiCreateCollection(name);
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('collections')
    .insert({ team_id: teamId(), name, data: { endpoints: [], vars: {} } })
    .select('id, name, data')
    .single();
  if (error) throw error;
  return { id: data.id, name: data.name, endpoints: [], vars: {} };
}

export async function saveCollection(collection: Collection): Promise<void> {
  if (!isCloudMode()) {
    await apiUpdateCollection(collection);
    return;
  }
  const sb = requireSupabase();
  const { error } = await sb
    .from('collections')
    .update({
      name: collection.name,
      data: { endpoints: collection.endpoints, vars: collection.vars },
      updated_at: new Date().toISOString(),
    })
    .eq('id', collection.id)
    .eq('team_id', teamId());
  if (error) throw error;
}

export async function removeCollection(id: string): Promise<void> {
  if (!isCloudMode()) return apiDeleteCollection(id);
  const sb = requireSupabase();
  const { error } = await sb.from('collections').delete().eq('id', id).eq('team_id', teamId());
  if (error) throw error;
}

export async function importCollectionContent(content: string): Promise<Collection> {
  if (!isCloudMode()) return apiImportCollection(content);
  // Rust still owns Postman parsing; cloud mode persists the parsed result.
  const { data: parsed } = await apiClient.post<Collection>('/api/collections/parse', {
    content,
  });
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('collections')
    .insert({
      team_id: teamId(),
      name: parsed.name,
      data: { endpoints: parsed.endpoints, vars: parsed.vars },
    })
    .select('id')
    .single();
  if (error) throw error;
  return { ...parsed, id: data.id };
}

/* ----------------------------------------------------------- environments */

export async function listEnvironments(): Promise<EnvironmentEntity[]> {
  if (!isCloudMode()) return apiGetEnvironments();
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('environments')
    .select('id, name, base_url, is_default, variables, created_at')
    .eq('team_id', teamId())
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    id: r.id,
    name: r.name,
    base_url: r.base_url,
    is_default: r.is_default,
    variables: r.variables ?? [],
    created_at: r.created_at,
  }));
}

async function clearDefaultEnvironment(sb: ReturnType<typeof requireSupabase>) {
  const { error } = await sb
    .from('environments')
    .update({ is_default: false })
    .eq('team_id', teamId())
    .eq('is_default', true);
  if (error) throw error;
}

export async function createEnvironmentData(
  payload: UpsertEnvironmentPayload
): Promise<EnvironmentEntity> {
  if (!isCloudMode()) return apiCreateEnvironment(payload);
  const sb = requireSupabase();
  if (payload.is_default) await clearDefaultEnvironment(sb);
  const { data, error } = await sb
    .from('environments')
    .insert({
      team_id: teamId(),
      name: payload.name,
      base_url: payload.base_url,
      is_default: payload.is_default,
      variables: payload.variables,
    })
    .select('id, name, base_url, is_default, variables, created_at')
    .single();
  if (error) throw error;
  return { ...data, variables: data.variables ?? [] } as EnvironmentEntity;
}

export async function updateEnvironmentData(
  id: string,
  payload: UpsertEnvironmentPayload
): Promise<EnvironmentEntity> {
  if (!isCloudMode()) return apiUpdateEnvironment(id, payload);
  const sb = requireSupabase();
  if (payload.is_default) await clearDefaultEnvironment(sb);
  const { data, error } = await sb
    .from('environments')
    .update({
      name: payload.name,
      base_url: payload.base_url,
      is_default: payload.is_default,
      variables: payload.variables,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('team_id', teamId())
    .select('id, name, base_url, is_default, variables, created_at')
    .single();
  if (error) throw error;
  return { ...data, variables: data.variables ?? [] } as EnvironmentEntity;
}

export async function removeEnvironment(id: string): Promise<void> {
  if (!isCloudMode()) return apiDeleteEnvironment(id);
  const sb = requireSupabase();
  const { error } = await sb.from('environments').delete().eq('id', id).eq('team_id', teamId());
  if (error) throw error;
}

export async function importEnvironmentContent(content: string): Promise<EnvironmentEntity> {
  if (!isCloudMode()) return apiImportEnvironment(content);
  const { data: parsed } = await apiClient.post<{
    name: string;
    base_url: string;
    variables: EnvironmentEntity['variables'];
  }>('/api/environments/parse', { content });
  return createEnvironmentData({
    name: parsed.name,
    base_url: parsed.base_url,
    is_default: false,
    variables: parsed.variables,
  });
}

/* ---------------------------------------------------- comparison history */

export async function listComparisons(): Promise<HistoryItem[]> {
  if (!isCloudMode()) return apiGetHistory();
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('comparison_history')
    .select('id, created_at, data')
    .eq('team_id', teamId())
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    ...(r.data as object),
    id: r.id,
    created_at: r.created_at,
  })) as HistoryItem[];
}

export async function removeComparison(id: string): Promise<void> {
  if (!isCloudMode()) return apiDeleteHistoryItem(id);
  const sb = requireSupabase();
  const { error } = await sb
    .from('comparison_history')
    .delete()
    .eq('id', id)
    .eq('team_id', teamId());
  if (error) throw error;
}

/** Cloud-mode insert; local mode persists server-side during the compare. */
export async function insertComparisonCloud(
  record: Omit<HistoryItem, 'id' | 'created_at'>
): Promise<void> {
  const sb = requireSupabase();
  const left = capBody(record.left_json);
  const right = capBody(record.right_json);
  const { error } = await sb.from('comparison_history').insert({
    team_id: teamId(),
    data: { ...record, left_json: left.body, right_json: right.body },
  });
  if (error) throw error;
}

/* ------------------------------------------------------- request history */

export async function listRequestLog(limit = 200): Promise<RequestHistorySummary[]> {
  if (!isCloudMode()) return apiGetRequestHistory(limit);
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('request_history')
    .select('id, created_at, summary')
    .eq('team_id', teamId())
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    ...(r.summary as object),
    id: r.id,
    created_at: r.created_at,
  })) as RequestHistorySummary[];
}

export async function getRequestLogEntry(id: string): Promise<RequestHistoryEntry> {
  if (!isCloudMode()) return apiGetRequestHistoryEntry(id);
  const sb = requireSupabase();
  const { data, error } = await sb
    .from('request_history')
    .select('id, created_at, summary, detail')
    .eq('id', id)
    .eq('team_id', teamId())
    .single();
  if (error) throw error;
  return {
    ...(data.summary as object),
    ...(data.detail as object),
    id: data.id,
    created_at: data.created_at,
  } as RequestHistoryEntry;
}

export async function removeRequestLogEntry(id: string): Promise<void> {
  if (!isCloudMode()) return apiDeleteRequestHistoryEntry(id);
  const sb = requireSupabase();
  const { error } = await sb
    .from('request_history')
    .delete()
    .eq('id', id)
    .eq('team_id', teamId());
  if (error) throw error;
}

export interface RequestLogInsert {
  summary: Omit<RequestHistorySummary, 'id' | 'created_at'>;
  detail: {
    env_id: string;
    content_type: string;
    request_json: string;
    response_body: string;
    response_headers_json: string;
  };
}

/** Cloud-mode insert; local mode auto-logs server-side during execute. */
export async function insertRequestLogCloud(entry: RequestLogInsert): Promise<void> {
  const sb = requireSupabase();
  const { body, truncated } = capBody(entry.detail.response_body);
  const { error } = await sb.from('request_history').insert({
    team_id: teamId(),
    summary: { ...entry.summary, response_truncated: truncated },
    detail: { ...entry.detail, response_body: body },
  });
  if (error) throw error;
}
