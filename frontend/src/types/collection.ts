import { HeaderPair } from './request';

export interface CollectionEndpoint {
  id: number;
  name: string;
  method: string;
  path: string;
  query: string;
  headers: HeaderPair[];
  body?: string | null;
  folder: string;
  pre_request_script?: string;
  test_script?: string;
}

export interface Collection {
  id: string;
  name: string;
  endpoints: CollectionEndpoint[];
  vars: Record<string, string>;
}

export interface ImportCollectionRequest {
  content: string;
}
