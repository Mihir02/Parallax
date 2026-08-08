import { create } from 'zustand';
import { Collection, CollectionEndpoint } from '../types/collection';

export const DEMO_COLLECTION: any = {
  info: { name: "Orders API — demo" },
  item: [
    {
      name: "Catalog",
      item: [
        { name: "List products", request: { method: "GET", url: { raw: "{{baseUrl}}/v2/products?limit=20" } } },
        { name: "Get product", request: { method: "GET", url: { raw: "{{baseUrl}}/v2/products/prd_284" } } },
      ],
    },
    {
      name: "Orders",
      item: [
        { name: "Get order detail", request: { method: "GET", url: { raw: "{{baseUrl}}/v2/orders/ord_9War31" } } },
        { name: "Create order", request: { method: "POST", url: { raw: "{{baseUrl}}/v2/orders" }, body: { mode: "raw", raw: '{"sku":"TSHIRT-M","qty":2}' } } },
      ],
    },
    { name: "Health check", request: { method: "GET", url: { raw: "{{baseUrl}}/healthz" } } },
  ],
};

interface CollectionState {
  collection: Collection | null;
  selectedId: number | null;
  isDemo: boolean;
  varValues: Record<string, string>;
  setCollection: (collection: Collection, isDemo?: boolean) => void;
  selectEndpoint: (id: number) => void;
  setVarValue: (key: string, value: string) => void;
  getSelectedEndpoint: () => CollectionEndpoint | null;
}

export const useCollectionStore = create<CollectionState>((set, get) => ({
  collection: null,
  selectedId: null,
  isDemo: false,
  varValues: {},

  setCollection: (collection: Collection, isDemo = false) => {
    set({
      collection,
      isDemo,
      selectedId: collection.endpoints.length > 0 ? collection.endpoints[0].id : null,
      varValues: { ...collection.vars },
    });
  },

  selectEndpoint: (id: number) => {
    set({ selectedId: id });
  },

  setVarValue: (key: string, value: string) => {
    set((state) => ({
      varValues: { ...state.varValues, [key]: value },
    }));
  },

  getSelectedEndpoint: () => {
    const { collection, selectedId } = get();
    if (!collection || selectedId === null) return null;
    return collection.endpoints.find((e) => e.id === selectedId) || null;
  },
}));
