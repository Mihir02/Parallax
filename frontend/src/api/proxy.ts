import { apiClient } from './client';
import { ProxyExecuteRequest, ProxyExecuteResponse } from '../types/request';
import { CompareRequest, CompareResponse } from '../types/diff';

export async function executeProxy(payload: ProxyExecuteRequest): Promise<ProxyExecuteResponse> {
  const { data } = await apiClient.post<ProxyExecuteResponse>('/api/proxy/execute', payload);
  return data;
}

export async function compareDiff(payload: CompareRequest): Promise<CompareResponse> {
  const { data } = await apiClient.post<CompareResponse>('/api/diff/compare', payload);
  return data;
}
