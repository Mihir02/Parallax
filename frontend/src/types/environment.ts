export interface EnvVariable {
  key: string;
  value: string;
  enabled: boolean;
  secret: boolean;
}

export interface EnvironmentEntity {
  id: string;
  name: string;
  base_url: string;
  is_default: boolean;
  variables: EnvVariable[];
  created_at: string;
}

export interface UpsertEnvironmentPayload {
  name: string;
  base_url: string;
  is_default: boolean;
  variables: EnvVariable[];
}

export const emptyVariable = (): EnvVariable => ({
  key: '',
  value: '',
  enabled: true,
  secret: false,
});
