import { create } from 'zustand';
import { Collection, CollectionEndpoint } from '../types/collection';
import {
  deleteCollection,
  describeError,
  getCollections,
  importCollection,
} from '../api/client';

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
  selected: EndpointRef | null;
  load: (force?: boolean) => Promise<void>;
  importFromJson: (content: string) => Promise<Collection>;
  remove: (id: string) => Promise<void>;
  select: (ref: EndpointRef | null) => void;
  getEndpoint: (ref: EndpointRef) => { collection: Collection; endpoint: CollectionEndpoint } | null;
  clearError: () => void;
}

export const useCollectionStore = create<CollectionState>((set, get) => ({
  collections: [],
  loading: false,
  error: null,
  loaded: false,
  selected: null,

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

  remove: async (id) => {
    try {
      await deleteCollection(id);
      const { selected } = get();
      if (selected?.collectionId === id) set({ selected: null });
      await get().load(true);
    } catch (err) {
      set({ error: describeError(err, 'Could not delete the collection.') });
    }
  },

  select: (selected) => set({ selected }),

  getEndpoint: (ref) => {
    const collection = get().collections.find((c) => c.id === ref.collectionId);
    if (!collection) return null;
    const endpoint = collection.endpoints.find((e) => e.id === ref.endpointId);
    return endpoint ? { collection, endpoint } : null;
  },

  clearError: () => set({ error: null }),
}));
