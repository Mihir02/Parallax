import { create } from 'zustand';

interface EnvironmentState {
  envA: string;
  envB: string;
  authHeader: string;
  setEnvA: (val: string) => void;
  setEnvB: (val: string) => void;
  setAuthHeader: (val: string) => void;
  applyDemoEnvironments: () => void;
}

export const useEnvironmentStore = create<EnvironmentState>((set) => ({
  envA: 'https://api.staging.acme.dev',
  envB: 'https://api.prod.acme.dev',
  authHeader: '',

  setEnvA: (envA) => set({ envA }),
  setEnvB: (envB) => set({ envB }),
  setAuthHeader: (authHeader) => set({ authHeader }),
  applyDemoEnvironments: () =>
    set({
      envA: 'https://api.staging.acme.dev',
      envB: 'https://api.prod.acme.dev',
    }),
}));
