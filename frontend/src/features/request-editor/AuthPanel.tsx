import React from 'react';
import { AuthSpec, AuthType } from '../../types/request';

interface AuthPanelProps {
  auth: AuthSpec;
  onChange: (auth: AuthSpec) => void;
}

const OPTIONS: { id: AuthType; label: string }[] = [
  { id: 'none', label: 'No Auth' },
  { id: 'bearer', label: 'Bearer Token' },
  { id: 'basic', label: 'Basic Auth' },
  { id: 'api_key', label: 'API Key' },
];

const fieldClass =
  'w-full bg-surface-dim border border-outline-variant rounded px-sm py-[6px] font-code-sm text-code-sm text-on-surface outline-none focus:border-primary';

const labelClass =
  'flex flex-col gap-1 font-label-md text-label-md text-on-surface-variant uppercase tracking-wider text-[10px] font-bold';

export const AuthPanel: React.FC<AuthPanelProps> = ({ auth, onChange }) => {
  const switchType = (type: AuthType) => {
    if (type === auth.type) return;
    switch (type) {
      case 'none':
        return onChange({ type: 'none' });
      case 'bearer':
        return onChange({ type: 'bearer', token: '' });
      case 'basic':
        return onChange({ type: 'basic', username: '', password: '' });
      case 'api_key':
        return onChange({ type: 'api_key', key: '', value: '', location: 'header' });
    }
  };

  return (
    <div className="p-panel-padding flex flex-col gap-md max-w-2xl">
      <label className={labelClass}>
        <span>Authorization Type</span>
        <select
          value={auth.type}
          onChange={(e) => switchType(e.target.value as AuthType)}
          className={`${fieldClass} cursor-pointer max-w-xs`}
        >
          {OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      {auth.type === 'none' && (
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          This request is sent without an Authorization header.
        </p>
      )}

      {auth.type === 'bearer' && (
        <label className={labelClass}>
          <span>Token</span>
          <input
            className={fieldClass}
            value={auth.token}
            onChange={(e) => onChange({ ...auth, token: e.target.value })}
            placeholder="{{accessToken}}"
            spellCheck={false}
          />
          <span className="normal-case tracking-normal font-normal text-[11px] text-on-surface-variant">
            Sent as <code className="font-mono">Authorization: Bearer &lt;token&gt;</code>
          </span>
        </label>
      )}

      {auth.type === 'basic' && (
        <div className="grid grid-cols-2 gap-md">
          <label className={labelClass}>
            <span>Username</span>
            <input
              className={fieldClass}
              value={auth.username}
              onChange={(e) => onChange({ ...auth, username: e.target.value })}
              spellCheck={false}
            />
          </label>
          <label className={labelClass}>
            <span>Password</span>
            <input
              className={fieldClass}
              type="password"
              value={auth.password}
              onChange={(e) => onChange({ ...auth, password: e.target.value })}
            />
          </label>
        </div>
      )}

      {auth.type === 'api_key' && (
        <div className="flex flex-col gap-md">
          <div className="grid grid-cols-2 gap-md">
            <label className={labelClass}>
              <span>Key</span>
              <input
                className={fieldClass}
                value={auth.key}
                onChange={(e) => onChange({ ...auth, key: e.target.value })}
                placeholder="X-Api-Key"
                spellCheck={false}
              />
            </label>
            <label className={labelClass}>
              <span>Value</span>
              <input
                className={fieldClass}
                value={auth.value}
                onChange={(e) => onChange({ ...auth, value: e.target.value })}
                placeholder="{{apiKey}}"
                spellCheck={false}
              />
            </label>
          </div>
          <label className={labelClass}>
            <span>Add To</span>
            <select
              className={`${fieldClass} cursor-pointer max-w-xs`}
              value={auth.location}
              onChange={(e) =>
                onChange({ ...auth, location: e.target.value as 'header' | 'query' })
              }
            >
              <option value="header">Header</option>
              <option value="query">Query Params</option>
            </select>
          </label>
        </div>
      )}
    </div>
  );
};
