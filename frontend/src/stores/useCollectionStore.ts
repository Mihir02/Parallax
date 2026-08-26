import { create } from 'zustand';
import { Collection, CollectionEndpoint } from '../types/collection';
import { describeError } from '../api/client';
import {
  createCollectionNamed,
  importCollectionContent,
  listCollections,
  removeCollection,
  saveCollection,
} from '../api/data';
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
  rename: (collectionId: string, name: string) => Promise<boolean>;
  /**
   * Insert or update one endpoint inside a collection. All blob mutations
   * funnel through `mutateCollection` (read latest, apply delta, PUT whole
   * document) so concurrent edits can't silently drop each other's saves.
   */
  saveEndpoint: (
    collectionId: string,
    endpoint: Omit<CollectionEndpoint, 'id'> & { id?: number }
  ) => Promise<CollectionEndpoint | null>;
  createEndpoint: (collectionId: string, folder: string) => Promise<CollectionEndpoint | null>;
  renameEndpoint: (collectionId: string, endpointId: number, name: string) => Promise<boolean>;
  duplicateEndpoint: (
    collectionId: string,
    endpointId: number
  ) => Promise<CollectionEndpoint | null>;
  removeEndpoint: (collectionId: string, endpointId: number) => Promise<boolean>;
  renameFolder: (collectionId: string, folder: string, nextName: string) => Promise<boolean>;
  removeFolder: (collectionId: string, folder: string) => Promise<boolean>;
  remove: (id: string) => Promise<void>;
  getEndpoint: (ref: EndpointRef) => { collection: Collection; endpoint: CollectionEndpoint } | null;
  clearError: () => void;
}

const nextEndpointId = (c: Collection) =>
  c.endpoints.reduce((max, e) => Math.max(max, e.id), -1) + 1;

/**
 * Read the latest collection, apply a delta, PUT the whole document, refresh.
 * Returns the updated collection, or null when the mutation failed/aborted.
 */
async function mutateCollection(
  collectionId: string,
  fn: (c: Collection) => Collection | null,
  failMessage: string
): Promise<Collection | null> {
  const store = useCollectionStore.getState();
  const collection = store.collections.find((c) => c.id === collectionId);
  if (!collection) {
    useCollectionStore.setState({ error: 'That collection no longer exists.' });
    return null;
  }
  const next = fn(collection);
  if (!next) return null;
  try {
    await saveCollection(next);
    await useCollectionStore.getState().load(true);
    return next;
  } catch (err) {
    useCollectionStore.setState({ error: describeError(err, failMessage) });
    return null;
  }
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
      set({ collections: await listCollections(), loaded: true });
    } catch (err) {
      set({ error: describeError(err, 'Could not load collections.') });
    } finally {
      set({ loading: false });
    }
  },

  importFromJson: async (content) => {
    // Errors propagate so the import dialog can show the parser's message.
    const collection = await importCollectionContent(content);
    await get().load(true);
    return collection;
  },

  create: async (name) => {
    try {
      const collection = await createCollectionNamed(name);
      await get().load(true);
      return collection;
    } catch (err) {
      set({ error: describeError(err, 'Could not create the collection.') });
      return null;
    }
  },

  rename: async (collectionId, name) => {
    const trimmed = name.trim();
    if (!trimmed) return false;
    return (
      (await mutateCollection(
        collectionId,
        (c) => ({ ...c, name: trimmed }),
        'Could not rename the collection.'
      )) !== null
    );
  },

  saveEndpoint: async (collectionId, endpoint) => {
    let saved: CollectionEndpoint | null = null;
    await mutateCollection(
      collectionId,
      (c) => {
        if (endpoint.id !== undefined && c.endpoints.some((e) => e.id === endpoint.id)) {
          saved = { ...endpoint, id: endpoint.id } as CollectionEndpoint;
          return {
            ...c,
            endpoints: c.endpoints.map((e) => (e.id === saved!.id ? saved! : e)),
          };
        }
        saved = { ...endpoint, id: nextEndpointId(c) } as CollectionEndpoint;
        return { ...c, endpoints: [...c.endpoints, saved] };
      },
      'Could not save the request into the collection.'
    );
    return saved;
  },

  createEndpoint: async (collectionId, folder) => {
    let created: CollectionEndpoint | null = null;
    await mutateCollection(
      collectionId,
      (c) => {
        created = {
          id: nextEndpointId(c),
          name: 'New Request',
          method: 'GET',
          path: '',
          query: '',
          headers: [],
          body: null,
          folder,
        };
        return { ...c, endpoints: [...c.endpoints, created] };
      },
      'Could not create the request.'
    );
    return created;
  },

  renameEndpoint: async (collectionId, endpointId, name) => {
    const trimmed = name.trim();
    if (!trimmed) return false;
    const result = await mutateCollection(
      collectionId,
      (c) => ({
        ...c,
        endpoints: c.endpoints.map((e) =>
          e.id === endpointId ? { ...e, name: trimmed } : e
        ),
      }),
      'Could not rename the request.'
    );
    if (result) {
      useEditorStore.getState().retitleBoundTab(collectionId, endpointId, trimmed);
    }
    return result !== null;
  },

  duplicateEndpoint: async (collectionId, endpointId) => {
    let copy: CollectionEndpoint | null = null;
    await mutateCollection(
      collectionId,
      (c) => {
        const source = c.endpoints.find((e) => e.id === endpointId);
        if (!source) return null;
        copy = { ...source, id: nextEndpointId(c), name: `${source.name} (copy)` };
        return { ...c, endpoints: [...c.endpoints, copy] };
      },
      'Could not duplicate the request.'
    );
    return copy;
  },

  removeEndpoint: async (collectionId, endpointId) => {
    const result = await mutateCollection(
      collectionId,
      (c) => ({ ...c, endpoints: c.endpoints.filter((e) => e.id !== endpointId) }),
      'Could not remove the request from the collection.'
    );
    if (result) {
      useEditorStore.getState().unbindEndpoints(collectionId, [endpointId]);
    }
    return result !== null;
  },

  renameFolder: async (collectionId, folder, nextName) => {
    const trimmed = nextName.trim();
    const result = await mutateCollection(
      collectionId,
      (c) => ({
        ...c,
        endpoints: c.endpoints.map((e) =>
          e.folder === folder ? { ...e, folder: trimmed } : e
        ),
      }),
      'Could not rename the folder.'
    );
    return result !== null;
  },

  removeFolder: async (collectionId, folder) => {
    let removedIds: number[] = [];
    const result = await mutateCollection(
      collectionId,
      (c) => {
        removedIds = c.endpoints.filter((e) => e.folder === folder).map((e) => e.id);
        return { ...c, endpoints: c.endpoints.filter((e) => e.folder !== folder) };
      },
      'Could not delete the folder.'
    );
    if (result && removedIds.length > 0) {
      useEditorStore.getState().unbindEndpoints(collectionId, removedIds);
    }
    return result !== null;
  },

  remove: async (id) => {
    try {
      await removeCollection(id);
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
