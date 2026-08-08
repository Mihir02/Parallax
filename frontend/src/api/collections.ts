import { apiClient } from './client';
import { Collection, ImportCollectionRequest } from '../types/collection';

export async function importCollection(content: string): Promise<Collection> {
  const { data } = await apiClient.post<Collection>('/api/collections/import', { content });
  return data;
}
