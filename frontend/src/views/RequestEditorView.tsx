import React, { useEffect, useState } from 'react';
import { RequestEditor } from '../features/request-editor/RequestEditor';
import { EditorTabBar } from '../features/request-editor/EditorTabBar';
import { SaveRequestDialog } from '../features/collections/SaveRequestDialog';
import { CodeSnippetDialog } from '../features/request-editor/CodeSnippetDialog';
import { endpointFromSpec } from '../features/collections/endpointSpec';
import { useEditorStore } from '../stores/useEditorStore';
import { useEnvironmentStore } from '../stores/useEnvironmentStore';
import { useCollectionStore } from '../stores/useCollectionStore';
import { Code2, Save, Trash2 } from 'lucide-react';

/**
 * The Editor screen: a tab bar of open requests over the shared RequestEditor.
 * All state lives in useEditorStore, so switching app screens loses nothing.
 */
export const RequestEditorView: React.FC = () => {
  const { environments, load: loadEnvironments, defaultEnvironmentId } = useEnvironmentStore();
  const loadCollections = useCollectionStore((s) => s.load);
  const removeEndpoint = useCollectionStore((s) => s.removeEndpoint);

  const saveEndpoint = useCollectionStore((s) => s.saveEndpoint);
  const collections = useCollectionStore((s) => s.collections);

  const tabs = useEditorStore((s) => s.tabs);
  const activeTabId = useEditorStore((s) => s.activeTabId);
  const updateRequest = useEditorStore((s) => s.updateRequest);
  const setActivePanel = useEditorStore((s) => s.setActivePanel);
  const send = useEditorStore((s) => s.send);
  const closeTab = useEditorStore((s) => s.closeTab);
  const markSaved = useEditorStore((s) => s.markSaved);

  const tab = tabs.find((t) => t.id === activeTabId) ?? tabs[0] ?? null;

  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [codeDialogOpen, setCodeDialogOpen] = useState(false);

  useEffect(() => {
    void loadEnvironments();
    void loadCollections();
  }, [loadEnvironments, loadCollections]);

  // Adopt the default environment for tabs that haven't chosen one yet.
  useEffect(() => {
    if (environments.length === 0 || !tab) return;
    if (tab.request.environment_id === null) {
      const id = defaultEnvironmentId();
      if (id) {
        useEditorStore.setState((s) => ({
          tabs: s.tabs.map((t) =>
            t.request.environment_id === null
              ? { ...t, request: { ...t.request, environment_id: id } }
              : t
          ),
        }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [environments.length, tab?.id]);

  if (!tab) return null;

  const handleDeleteFromCollection = async () => {
    if (!tab.binding) return;
    const ok = await removeEndpoint(tab.binding.collectionId, tab.binding.endpointId);
    if (ok) closeTab(tab.id);
  };

  // Bound tabs save in place; unbound tabs (or a vanished collection) go
  // through the dialog to pick a destination.
  const handleSave = async () => {
    const binding = tab.binding;
    const bindingValid =
      binding && collections.some((c) => c.id === binding.collectionId);
    if (!binding || !bindingValid) {
      setSaveDialogOpen(true);
      return;
    }
    const existing = collections
      .find((c) => c.id === binding.collectionId)
      ?.endpoints.find((e) => e.id === binding.endpointId);
    const endpoint = {
      ...endpointFromSpec(tab.request, tab.title, existing?.folder ?? ''),
      id: binding.endpointId,
    };
    const saved = await saveEndpoint(binding.collectionId, endpoint);
    if (saved) markSaved(tab.id, binding, saved.name);
  };

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-surface h-full overflow-hidden">
      <EditorTabBar />
      <RequestEditor
        key={tab.id}
        request={tab.request}
        onChange={(next) => updateRequest(tab.id, next)}
        environments={environments}
        response={tab.response}
        running={tab.running}
        onSend={() => void send(tab.id)}
        title={tab.title}
        accentClass="bg-emerald-400"
        panel={tab.activePanel}
        onPanelChange={(p) => setActivePanel(tab.id, p)}
        splitStorageKey="editor.configResponse"
        responseNote={tab.replayNote}
        testResults={tab.testResults}
        actions={
          <div className="flex items-center gap-xs">
            <button
              onClick={() => setCodeDialogOpen(true)}
              title="Copy this request as code (cURL, Python, Rust, …)"
              className="p-1.5 rounded border border-outline-variant text-on-surface-variant hover:text-primary hover:border-primary/50 transition-colors"
            >
              <Code2 className="w-3.5 h-3.5" />
            </button>
            {tab.binding && (
              <button
                onClick={() => void handleDeleteFromCollection()}
                title="Delete this request from its collection"
                className="p-1.5 rounded border border-outline-variant text-on-surface-variant hover:text-error hover:border-error/50 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={() => void handleSave()}
              title={
                tab.binding
                  ? 'Save changes back to the collection'
                  : 'Save into a collection'
              }
              className="px-md py-[4px] rounded bg-surface-variant border border-outline-variant text-on-surface hover:bg-surface-bright font-label-md text-label-md transition-colors flex items-center gap-xs"
            >
              <Save className="w-3.5 h-3.5" />
              Save
            </button>
            <button
              onClick={() => setSaveDialogOpen(true)}
              title="Save a copy to another collection"
              className="px-sm py-[4px] rounded border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high font-label-md text-label-md transition-colors"
            >
              Save As
            </button>
          </div>
        }
      />

      <SaveRequestDialog
        isOpen={saveDialogOpen}
        onClose={() => setSaveDialogOpen(false)}
        tabId={tab.id}
      />

      <CodeSnippetDialog
        isOpen={codeDialogOpen}
        onClose={() => setCodeDialogOpen(false)}
        request={tab.request}
        environment={
          environments.find((e) => e.id === tab.request.environment_id) ?? null
        }
      />
    </main>
  );
};
