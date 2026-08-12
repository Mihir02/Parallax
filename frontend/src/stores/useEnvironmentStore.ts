import { create } from 'zustand';
import { EnvVariable, EnvironmentEntity, UpsertEnvironmentPayload } from '../types/environment';
import {
  createEnvironment,
  deleteEnvironment,
  describeError,
  getEnvironments,
  importEnvironment,
  updateEnvironment,
} from '../api/client';

/** Unsaved edits for the environment editor; survives screen switches. */
export interface EnvironmentDraft {
  name: string;
  base_url: string;
  is_default: boolean;
  variables: EnvVariable[];
}

interface EnvironmentState {
  environments: EnvironmentEntity[];
  loading: boolean;
  error: string | null;
  loaded: boolean;
  selectedId: string | null;
  draft: EnvironmentDraft | null;
  load: (force?: boolean) => Promise<void>;
  create: (payload: UpsertEnvironmentPayload) => Promise<EnvironmentEntity | null>;
  importFromJson: (content: string) => Promise<EnvironmentEntity>;
  update: (id: string, payload: UpsertEnvironmentPayload) => Promise<EnvironmentEntity | null>;
  remove: (id: string) => Promise<boolean>;
  select: (id: string | null) => void;
  setDraft: (draft: EnvironmentDraft | null) => void;
  /** The environment a new request should start with, if any. */
  defaultEnvironmentId: () => string | null;
}

export const useEnvironmentStore = create<EnvironmentState>((set, get) => ({
  environments: [],
  loading: false,
  error: null,
  loaded: false,
  selectedId: null,
  draft: null,

  select: (selectedId) => set({ selectedId }),
  setDraft: (draft) => set({ draft }),

  load: async (force = false) => {
    if (get().loading) return;
    if (get().loaded && !force) return;
    set({ loading: true, error: null });
    try {
      set({ environments: await getEnvironments(), loaded: true });
    } catch (err) {
      set({ error: describeError(err, 'Could not load environments.') });
    } finally {
      set({ loading: false });
    }
  },

  create: async (payload) => {
    try {
      const env = await createEnvironment(payload);
      await get().load(true);
      return env;
    } catch (err) {
      set({ error: describeError(err, 'Could not create the environment.') });
      return null;
    }
  },

  importFromJson: async (content) => {
    // Errors propagate so the import modal can show the parser's message.
    const env = await importEnvironment(content);
    await get().load(true);
    set({ selectedId: env.id, draft: null });
    return env;
  },

  update: async (id, payload) => {
    try {
      const env = await updateEnvironment(id, payload);
      await get().load(true);
      return env;
    } catch (err) {
      set({ error: describeError(err, 'Could not save the environment.') });
      return null;
    }
  },

  remove: async (id) => {
    try {
      await deleteEnvironment(id);
      await get().load(true);
      return true;
    } catch (err) {
      set({ error: describeError(err, 'Could not delete the environment.') });
      return false;
    }
  },

  defaultEnvironmentId: () => {
    const envs = get().environments;
    return envs.find((e) => e.is_default)?.id ?? envs[0]?.id ?? null;
  },
}));
