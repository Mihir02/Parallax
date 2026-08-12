import { CollectionEndpoint } from '../../types/collection';
import { RequestSpec, createRequestSpec, emptyKeyValue } from '../../types/request';

/** Build an editor request from a collection endpoint, splitting its stored query string. */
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
    pre_request_script: endpoint.pre_request_script ?? '',
    test_script: endpoint.test_script ?? '',
  });
}

/**
 * The inverse: a collection entry from the editor's request. Lossy by design —
 * CollectionEndpoint (the Postman-import shape) has no auth block and no
 * disabled rows or descriptions, so only enabled params/headers survive and
 * auth must be re-entered after loading. Matches what an import would produce.
 */
export function endpointFromSpec(
  spec: RequestSpec,
  name: string,
  folder: string
): Omit<CollectionEndpoint, 'id'> {
  const enabledParams = spec.params.filter((p) => p.enabled && p.key.trim());
  const query =
    enabledParams.length > 0
      ? '?' +
        enabledParams
          .map((p) => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`)
          .join('&')
      : '';

  return {
    name: name.trim() || spec.url || 'Untitled request',
    method: spec.method.toUpperCase(),
    path: spec.url,
    query,
    headers: spec.headers
      .filter((h) => h.enabled && h.key.trim())
      .map((h) => ({ key: h.key, value: h.value })),
    body: spec.body.mode === 'raw' && spec.body.content.trim() ? spec.body.content : null,
    folder: folder.trim(),
    pre_request_script: spec.pre_request_script,
    test_script: spec.test_script,
  };
}

/** Rehydrate a stored RequestSpec string, tolerating entries from older builds. */
export function parseRequestSpec(raw: string): RequestSpec {
  if (!raw) return createRequestSpec();
  try {
    return { ...createRequestSpec(), ...JSON.parse(raw) };
  } catch {
    return createRequestSpec();
  }
}
