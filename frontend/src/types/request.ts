import { DiffNode } from './diff';

export interface HeaderPair {
  key: string;
  value: string;
}

export interface EndpointDefinition {
  method: string;
  path: string;
  query: string;
  headers: HeaderPair[];
  body?: string | null;
}

export interface EnvironmentConfig {
  name: string;
  base_url: string;
  headers: HeaderPair[];
}

export interface ProxyExecuteRequest {
  endpoint: EndpointDefinition;
  env_a: EnvironmentConfig;
  env_b: EnvironmentConfig;
  variables: Record<string, string>;
  key_overrides: Record<string, string>;
}

export interface SingleResponseInfo {
  status: number;
  status_text: string;
  time_ms: number;
  size_bytes: number;
  content_type: string;
  body: string;
  error?: string | null;
}

export interface ProxyExecuteResponse {
  execution_id: string;
  env_a_response: SingleResponseInfo;
  env_b_response: SingleResponseInfo;
  diff_tree?: DiffNode | null;
}
