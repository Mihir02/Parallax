import React, { useEffect, useMemo, useState } from 'react';
import { EnvironmentDraft, useEnvironmentStore } from '../stores/useEnvironmentStore';
import { EnvVariable, EnvironmentEntity, emptyVariable } from '../types/environment';
import { NewEnvironmentModal } from '../features/environments/NewEnvironmentModal';
import { Check, Plus, Save, Star, Trash2 } from 'lucide-react';

const toDraft = (env: EnvironmentEntity): EnvironmentDraft => ({
  name: env.name,
  base_url: env.base_url,
  is_default: env.is_default,
  variables: env.variables.map((v) => ({ ...v })),
});

export const ManageEnvironmentsView: React.FC = () => {
  const { environments, loading, error, load, create, update, remove } = useEnvironmentStore();

  // Selection and draft live in the store so unsaved edits survive tab switches.
  const selectedId = useEnvironmentStore((s) => s.selectedId);
  const draft = useEnvironmentStore((s) => s.draft);
  const select = useEnvironmentStore((s) => s.select);
  const setDraft = useEnvironmentStore((s) => s.setDraft);

  const [saved, setSaved] = useState(false);
  const [chooserOpen, setChooserOpen] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  // Follow the selection; fall back to the first environment. An existing
  // draft for the same selection is kept — that's the whole point.
  useEffect(() => {
    if (environments.length === 0) {
      select(null);
      setDraft(null);
      return;
    }
    const target =
      environments.find((e) => e.id === selectedId) ??
      environments.find((e) => e.is_default) ??
      environments[0];
    if (target.id !== selectedId) {
      select(target.id);
      setDraft(toDraft(target));
    } else if (!draft) {
      setDraft(toDraft(target));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [environments, selectedId]);

  const selected = useMemo(
    () => environments.find((e) => e.id === selectedId) ?? null,
    [environments, selectedId]
  );

  const patchDraft = (fields: Partial<EnvironmentDraft>) =>
    setDraft(draft ? { ...draft, ...fields } : draft);

  const patchVariable = (index: number, fields: Partial<EnvVariable>) =>
    setDraft(
      draft
        ? {
            ...draft,
            variables: draft.variables.map((v, i) => (i === index ? { ...v, ...fields } : v)),
          }
        : draft
    );

  const addVariable = () =>
    setDraft(draft ? { ...draft, variables: [...draft.variables, emptyVariable()] } : draft);

  const removeVariable = (index: number) =>
    setDraft(
      draft ? { ...draft, variables: draft.variables.filter((_, i) => i !== index) } : draft
    );

  const handleCreateManually = async () => {
    const env = await create({
      name: `Environment ${environments.length + 1}`,
      base_url: '',
      is_default: environments.length === 0,
      variables: [],
    });
    if (env) {
      select(env.id);
      setDraft(toDraft(env));
    }
  };

  const handleSave = async () => {
    if (!selectedId || !draft) return;
    // Blank variable rows are drafts, not data.
    const variables = draft.variables.filter((v) => v.key.trim());
    const result = await update(selectedId, { ...draft, variables });
    if (result) {
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    }
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    if (await remove(selectedId)) {
      select(null);
      setDraft(null);
    }
  };

  const fieldClass =
    'w-full bg-transparent border-none text-on-surface px-sm py-[6px] outline-none placeholder:text-outline';

  return (
    <main className="flex-1 flex flex-col min-w-0 bg-surface h-full overflow-hidden">
      <div className="h-12 border-b border-outline-variant flex items-center justify-between px-md shrink-0 bg-surface select-none">
        <div className="flex items-center gap-sm">
          <span className="font-headline-md text-headline-md font-bold">Manage Environments</span>
          <div className="h-4 w-px bg-outline-variant mx-xs" />
          <span className="font-label-md text-label-md text-on-surface-variant">
            {environments.length}{' '}
            {environments.length === 1 ? 'environment' : 'environments'} configured
          </span>
        </div>
        <button
          onClick={() => setChooserOpen(true)}
          className="px-md py-[4px] rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md transition-colors flex items-center gap-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          New Environment
        </button>
      </div>

      <NewEnvironmentModal
        isOpen={chooserOpen}
        onClose={() => setChooserOpen(false)}
        onCreateManually={() => void handleCreateManually()}
      />

      {error && (
        <div className="px-md py-2 border-b border-outline-variant bg-error-container/20 text-error text-xs shrink-0 select-text">
          {error}
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        {/* Environment list */}
        <div className="w-64 border-r border-outline-variant bg-surface-container-low flex flex-col py-sm gap-xs select-none overflow-y-auto shrink-0">
          <div className="px-md py-xs font-label-md text-label-md text-on-surface-variant font-bold uppercase tracking-wider">
            Environments
          </div>

          {loading && environments.length === 0 && (
            <div className="px-md py-sm font-mono text-xs text-on-surface-variant">Loading…</div>
          )}

          {!loading && environments.length === 0 && (
            <div className="px-md py-sm font-mono text-xs text-on-surface-variant leading-relaxed">
              No environments yet. Create one to store a base URL and variables.
            </div>
          )}

          {environments.map((env) => (
            <button
              key={env.id}
              onClick={() => {
                select(env.id);
                setDraft(toDraft(env));
              }}
              className={`flex items-center justify-between px-md py-sm text-left font-label-md text-label-md transition-colors ${
                env.id === selectedId
                  ? 'bg-surface-container-highest text-primary border-l-2 border-primary font-bold'
                  : 'text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface border-l-2 border-transparent'
              }`}
            >
              <span className="truncate">{env.name}</span>
              {env.is_default && <Star className="w-3 h-3 text-tertiary shrink-0" />}
            </button>
          ))}
        </div>

        {/* Editor */}
        {draft && selected ? (
          <div className="flex-1 flex flex-col bg-surface overflow-y-auto p-md gap-md min-w-0">
            <div className="flex justify-between items-start pb-xs border-b border-outline-variant gap-md">
              <div className="flex flex-col gap-2 min-w-0 flex-1">
                <input
                  value={draft.name}
                  onChange={(e) => patchDraft({ name: e.target.value })}
                  aria-label="Environment name"
                  className="bg-transparent border border-transparent hover:border-outline-variant focus:border-primary rounded px-1.5 py-0.5 font-headline-md text-headline-md font-bold text-on-surface outline-none w-full max-w-md"
                />
                <label className="flex flex-col gap-1 max-w-xl">
                  <span className="font-label-md text-label-md text-on-surface-variant uppercase tracking-wider text-[10px] font-bold">
                    Base URL
                  </span>
                  <input
                    value={draft.base_url}
                    onChange={(e) => patchDraft({ base_url: e.target.value })}
                    placeholder="https://api.example.com"
                    spellCheck={false}
                    className="bg-surface-dim border border-outline-variant rounded px-sm py-[6px] font-code-sm text-code-sm text-on-surface outline-none focus:border-primary"
                  />
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Prepended to relative request URLs, and available as{' '}
                    <code className="font-mono">{'{{baseUrl}}'}</code>.
                  </span>
                </label>
              </div>

              <div className="flex items-center gap-sm shrink-0">
                <label className="flex items-center gap-1.5 font-label-md text-label-md text-on-surface-variant cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.is_default}
                    onChange={(e) => patchDraft({ is_default: e.target.checked })}
                    className="rounded border-outline-variant bg-surface-dim text-primary w-3 h-3 cursor-pointer"
                  />
                  Default
                </label>
                <button
                  onClick={() => void handleDelete()}
                  title="Delete this environment"
                  className="p-1.5 rounded border border-outline-variant text-on-surface-variant hover:text-error hover:border-error/50 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => void handleSave()}
                  className="px-md py-sm rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md transition-colors flex items-center gap-xs"
                >
                  {saved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                  {saved ? 'Saved' : 'Save'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <h3 className="font-label-md text-label-md font-bold text-on-surface uppercase tracking-wider">
                Variables
              </h3>
              <button
                onClick={addVariable}
                className="flex items-center gap-1 px-2 py-1 rounded border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors font-label-md text-label-md"
              >
                <Plus className="w-3 h-3" /> Add Variable
              </button>
            </div>

            <div className="flex flex-col font-code-sm text-code-sm border border-outline-variant rounded bg-surface-dim overflow-hidden">
              <div className="flex items-center border-b border-outline-variant text-on-surface-variant bg-surface-container-low px-sm py-[6px] uppercase tracking-wider text-[10px] font-bold">
                <div className="w-8 flex justify-center" />
                <div className="flex-1 border-r border-outline-variant px-sm">Variable Key</div>
                <div className="flex-[2] border-r border-outline-variant px-sm">Value</div>
                <div className="w-20 px-sm text-center">Secret</div>
                <div className="w-10" />
              </div>

              {draft.variables.map((v, i) => (
                <div
                  key={i}
                  className="flex items-center border-b border-outline-variant last:border-b-0 hover:bg-surface-variant group"
                >
                  <div className="w-8 flex justify-center">
                    <input
                      type="checkbox"
                      checked={v.enabled}
                      onChange={(e) => patchVariable(i, { enabled: e.target.checked })}
                      aria-label={`Enable ${v.key || 'variable'}`}
                      className="rounded border-outline-variant bg-surface-dim text-primary w-3 h-3 cursor-pointer"
                    />
                  </div>
                  <div className="flex-1 border-r border-outline-variant">
                    <input
                      className={fieldClass}
                      value={v.key}
                      onChange={(e) => patchVariable(i, { key: e.target.value })}
                      placeholder="apiKey"
                      spellCheck={false}
                      aria-label="Variable key"
                    />
                  </div>
                  <div className="flex-[2] border-r border-outline-variant">
                    <input
                      className={fieldClass}
                      type={v.secret ? 'password' : 'text'}
                      value={v.value}
                      onChange={(e) => patchVariable(i, { value: e.target.value })}
                      placeholder="value"
                      spellCheck={false}
                      aria-label="Variable value"
                    />
                  </div>
                  <div className="w-20 px-sm text-center">
                    <input
                      type="checkbox"
                      checked={v.secret}
                      onChange={(e) => patchVariable(i, { secret: e.target.checked })}
                      aria-label="Mask this value"
                      className="rounded border-outline-variant bg-surface-dim text-primary w-3 h-3 cursor-pointer"
                    />
                  </div>
                  <div className="w-10 flex justify-center">
                    <button
                      onClick={() => removeVariable(i)}
                      title="Remove variable"
                      className="opacity-0 group-hover:opacity-100 text-on-surface-variant hover:text-error transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              {draft.variables.length === 0 && (
                <div className="px-sm py-3 text-on-surface-variant font-mono text-xs">
                  No variables. Add one to use <code>{'{{name}}'}</code> in URLs, headers, auth and
                  bodies.
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-on-surface-variant font-mono text-xs">
            {loading ? 'Loading environments…' : 'Select or create an environment.'}
          </div>
        )}
      </div>
    </main>
  );
};
