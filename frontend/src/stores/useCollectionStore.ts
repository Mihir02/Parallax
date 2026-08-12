import { create } from 'zustand';
import { Collection, CollectionEndpoint } from '../types/collection';
import {
  createCollection,
  deleteCollection,
  describeError,
  getCollections,
  importCollection,
  updateCollection,
} from '../api/client';
import { useEditorStore } from './useEditorStore';

/** A request selected from the collection tree, addressed by collection + endpoint. */
export interface EndpointRef {
  collectionId: string;
  endpointId: number;
}

interface CollectionState {
  collections: Collection[];
  loading: boolean;
  error: string | null;
  loaded: boolean;
  load: (force?: boolean) => Promise<void>;
  importFromJson: (content: string) => Promise<Collection>;
  create: (name: string) => Promise<Collection | null>;
  /**
   * Insert or update one endpoint inside a collection. All blob mutations
   * funnel through here (read latest, apply delta, PUT whole document) so two
   * concurrent editor tabs can't silently drop each other's saves.
   */
  saveEndpoint: (
    collectionId: string,
    endpoint: Omit<CollectionEndpoint, 'id'> & { id?: number }
  ) => Promise<CollectionEndpoint | null>;
  removeEndpoint: (collectionId: string, endpointId: number) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
  getEndpoint: (ref: EndpointRef) => { collection: Collection; endpoint: CollectionEndpoint } | null;
  clearError: () => void;
}

export const useCollectionStore = create<CollectionState>((set, get) => ({
  collections: [],
  loading: false,
  error: null,
  loaded: false,

  load: async (force = false) => {
    if (get().loading) return;
    if (get().loaded && !force) return;
    set({ loading: true, error: null });
    try {
      set({ collections: await getCollections(), loaded: true });
    } catch (err) {
      set({ error: describeError(err, 'Could not load collections.') });
    } finally {
      set({ loading: false });
    }
  },

  importFromJson: async (content) => {
    // Errors propagate so the import dialog can show the parser's message.
    const collection = await importCollection(content);
    await get().load(true);
    return collection;
  },

  create: async (name) => {
    try {
      const collection = await createCollection(name);
      await get().load(true);
      return collection;
    } catch (err) {
      set({ error: describeError(err, 'Could not create the collection.') });
      return null;
    }
  },

  saveEndpoint: async (collectionId, endpoint) => {
    const collection = get().collections.find((c) => c.id === collectionId);
    if (!collection) {
      set({ error: 'That collection no longer exists.' });
      return null;
    }

    let saved: CollectionEndpoint;
    let endpoints: CollectionEndpoint[];

    if (endpoint.id !== undefined && collection.endpoints.some((e) => e.id === endpoint.id)) {
      saved = { ...endpoint, id: endpoint.id } as CollectionEndpoint;
      endpoints = collection.endpoints.map((e) => (e.id === saved.id ? saved : e));
    } else {
      const nextId = collection.endpoints.reduce((max, e) => Math.max(max, e.id), -1) + 1;
      saved = { ...endpoint, id: nextId } as CollectionEndpoint;
      endpoints = [...collection.endpoints, saved];
    }

    try {
      await updateCollection({ ...collection, endpoints });
      await get().load(true);
      return saved;
    } catch (err) {
      set({ error: describeError(err, 'Could not save the request into the collection.') });
      return null;
    }
  },

  removeEndpoint: async (collectionId, endpointId) => {
    const collection = get().collections.find((c) => c.id === collectionId);
    if (!collection) return false;
    try {
      await updateCollection({
        ...collection,
        endpoints: collection.endpoints.filter((e) => e.id !== endpointId),
      });
      await get().load(true);
      return true;
    } catch (err) {
      set({ error: describeError(err, 'Could not remove the request from the collection.') });
      return false;
    }
  },

  remove: async (id) => {
    try {
      await deleteCollection(id);
      // Editor tabs bound to this collection become unsaved scratch tabs.
      useEditorStore.getState().unbindCollection(id);
      await get().load(true);
    } catch (err) {
      set({ error: describeError(err, 'Could not delete the collection.') });
    }
  },

  getEndpoint: (ref) => {
    const collection = get().collections.find((c) => c.id === ref.collectionId);
    if (!collection) return null;
    const endpoint = collection.endpoints.find((e) => e.id === ref.endpointId);
    return endpoint ? { collection, endpoint } : null;
  },

  clearError: () => set({ error: null }),
}));
