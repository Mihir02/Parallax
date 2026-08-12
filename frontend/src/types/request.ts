import { DiffNode } from './diff';

export interface HeaderPair {
  key: string;
  value: string;
}

/** A row in the Params / Headers tables. */
export interface KeyValue {
  key: string;
  value: string;
  enabled: boolean;
  description: string;
}

export const emptyKeyValue = (): KeyValue => ({
  key: '',
  value: '',
  enabled: true,
  description: '',
});

export type AuthType = 'none' | 'bearer' | 'basic' | 'api_key';

export type AuthSpec =
  | { type: 'none' }
  | { type: 'bearer'; token: string }
  | { type: 'basic'; username: string; password: string }
  | { type: 'api_key'; key: string; value: string; location: 'header' | 'query' };

export type BodySpec =
  | { mode: 'none' }
  | { mode: 'raw'; content: string; content_type: string };

export interface RequestSpec {
  method: string;
  url: string;
  params: KeyValue[];
  headers: KeyValue[];
  auth: AuthSpec;
  body: BodySpec;
  environment_id: string | null;
  variables: Record<string, string>;
  label: string;
  /** Postman-style scripts, run by the frontend sandbox around the send. */
  pre_request_script: string;
  test_script: string;
}

export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const;

export const createRequestSpec = (overrides: Partial<RequestSpec> = {}): RequestSpec => ({
  method: 'GET',
  url: '',
  params: [],
  headers: [],
  auth: { type: 'none' },
  body: { mode: 'none' },
  environment_id: null,
  variables: {},
  label: '',
  pre_request_script: '',
  test_script: '',
  ...overrides,
});

export interface ExecutedResponse {
  status: number;
  status_text: string;
  time_ms: number;
  size_bytes: number;
  content_type: string;
  headers: HeaderPair[];
  body: string;
  error: string | null;
  resolved_url: string;
  method: string;
}

export interface ExecuteRequestResponse {
  execution_id: string;
  response: ExecutedResponse;
}

export interface CompareRequestsResponse {
  execution_id: string;
  left: ExecutedResponse;
  right: ExecutedResponse;
  left_label: string;
  right_label: string;
  diff_tree: DiffNode | null;
  diff_error: string | null;
  history_id: string | null;
}
