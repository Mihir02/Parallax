import { create } from 'zustand';
import { EnvironmentEntity, UpsertEnvironmentPayload } from '../types/environment';
import {
  createEnvironment,
  deleteEnvironment,
  describeError,
  getEnvironments,
  updateEnvironment,
} from '../api/client';

interface EnvironmentState {
  environments: EnvironmentEntity[];
  loading: boolean;
  error: string | null;
  loaded: boolean;
  load: (force?: boolean) => Promise<void>;
  create: (payload: UpsertEnvironmentPayload) => Promise<EnvironmentEntity | null>;
  update: (id: string, payload: UpsertEnvironmentPayload) => Promise<EnvironmentEntity | null>;
  remove: (id: string) => Promise<boolean>;
  /** The environment a new request should start with, if any. */
  defaultEnvironmentId: () => string | null;
}

export const useEnvironmentStore = create<EnvironmentState>((set, get) => ({
  environments: [],
  loading: false,
  error: null,
  loaded: false,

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
