import React, { useEffect, useState } from 'react';
import { RequestEditor } from '../features/request-editor/RequestEditor';
import { useEnvironmentStore } from '../stores/useEnvironmentStore';
import { useCollectionStore } from '../stores/useCollectionStore';
import { describeError, executeRequest } from '../api/client';
import {
  ExecutedResponse,
  RequestSpec,
  createRequestSpec,
  emptyKeyValue,
} from '../types/request';
import { CollectionEndpoint } from '../types/collection';

/** Build a request from a collection endpoint, splitting its stored query string. */
export function specFromEndpoint(
  endpoint: CollectionEndpoint,
  environmentId: string | null
): RequestSpec {
  const params = new URLSearchParams(endpoint.query.replace(/^\?/, ''));
  return createRequestSpec({
    method: endpoint.method,
    url: endpoint.path,
    params: Array.from(params.entries()).map(([key, value]) => ({
      ...emptyKeyValue(),
      key,
      value,
    })),
    headers: endpoint.headers.map((h) => ({ ...emptyKeyValue(), key: h.key, value: h.value })),
    body: endpoint.body
      ? { mode: 'raw', content: endpoint.body, content_type: 'application/json' }
      : { mode: 'none' },
    environment_id: environmentId,
    label: endpoint.name,
  });
}

export const RequestEditorView: React.FC = () => {
  const { environments, load: loadEnvironments, defaultEnvironmentId } = useEnvironmentStore();
  const { selected, getEndpoint, load: loadCollections } = useCollectionStore();

  const [request, setRequest] = useState<RequestSpec>(() => createRequestSpec());
  const [response, setResponse] = useState<ExecutedResponse | null>(null);
  const [running, setRunning] = useState(false);
  const [title, setTitle] = useState('Untitled Request');

  useEffect(() => {
    loadEnvironments();
    loadCollections();
  }, [loadEnvironments, loadCollections]);

  // Adopt the default environment once environments arrive, without clobbering
  // a choice the user already made.
  useEffect(() => {
    setRequest((prev) =>
      prev.environment_id === null && environments.length > 0
        ? { ...prev, environment_id: defaultEnvironmentId() }
        : prev
    );
  }, [environments, defaultEnvironmentId]);

  // Load the endpoint picked in the sidebar tree.
  useEffect(() => {
    if (!selected) return;
    const found = getEndpoint(selected);
    if (!found) return;
    setRequest(specFromEndpoint(found.endpoint, defaultEnvironmentId()));
    setTitle(found.endpoint.name);
    setResponse(null);
  }, [selected, getEndpoint, defaultEnvironmentId]);

  const handleSend = async () => {
    setRunning(true);
    try {
      const result = await executeRequest(request);
      setResponse(result.response);
    } catch (err) {
      setResponse({
        status: 0,
        status_text: '',
        time_ms: 0,
        size_bytes: 0,
        content_type: '',
        headers: [],
        body: '',
        error: describeError(err, 'Could not reach the Parallax backend on port 8787.'),
        resolved_url: request.url,
        method: request.method,
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-surface h-full overflow-hidden">
      <RequestEditor
        request={request}
        onChange={setRequest}
        environments={environments}
        response={response}
        running={running}
        onSend={handleSend}
        title={title}
        accentClass="bg-emerald-400"
      />
    </main>
  );
};
