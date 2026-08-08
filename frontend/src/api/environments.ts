import { apiClient } from './client';
import { CreateEnvironmentPayload, EnvironmentEntity } from '../types/environment';

export async function fetchEnvironments(): Promise<EnvironmentEntity[]> {
  const { data } = await apiClient.get<EnvironmentEntity[]>('/api/environments');
  return data;
}

export async function createEnvironment(payload: CreateEnvironmentPayload): Promise<EnvironmentEntity> {
  const { data } = await apiClient.post<EnvironmentEntity>('/api/environments', payload);
  return data;
}
