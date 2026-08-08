export interface EnvironmentEntity {
  id: string;
  name: string;
  base_url: string;
  is_default: boolean;
  created_at: string;
}

export interface CreateEnvironmentPayload {
  name: string;
  base_url: string;
}

export interface VariableEntity {
  id: string;
  env_id: string;
  key: string;
  value: string;
  is_secret: boolean;
}
