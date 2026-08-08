import React, { useState } from 'react';
import { useEnvironmentStore } from '../../stores/useEnvironmentStore';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { X, Plus, Shield } from 'lucide-react';

interface EnvironmentModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EnvironmentModal: React.FC<EnvironmentModalProps> = ({ isOpen, onClose }) => {
  const { envA, envB, setEnvA, setEnvB } = useEnvironmentStore();
  const [variables, setVariables] = useState([
    { key: 'baseUrl', valA: 'https://api.staging.acme.dev', valB: 'https://api.prod.acme.dev', isSecret: false },
    { key: 'apiKey', valA: 'stg_key_9921', valB: 'prod_key_4412', isSecret: true },
    { key: 'timeoutMs', valA: '5000', valB: '3000', isSecret: false },
  ]);

  if (!isOpen) return null;

  const addVariable = () => {
    setVariables([...variables, { key: '', valA: '', valB: '', isSecret: false }]);
  };

  const updateVariable = (index: number, field: string, value: any) => {
    const updated = [...variables];
    updated[index] = { ...updated[index], [field]: value };
    setVariables(updated);
  };

  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
      <div className="bg-surface border border-border rounded-lg w-full max-w-3xl p-5 flex flex-col gap-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 className="font-semibold text-sm text-text-primary">Environment & Variable Manager</h3>
            <p className="text-xs text-text-faint mt-0.5">
              Configure base URLs and variable overrides for Environment A and Environment B.
            </p>
          </div>
          <button onClick={onClose} className="text-text-faint hover:text-text-primary">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Base URLs */}
        <div className="grid grid-cols-2 gap-4">
          <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-accent">
            <span>Environment A Base URL</span>
            <Input value={envA} onChange={(e) => setEnvA(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-wider text-accent-purple">
            <span>Environment B Base URL</span>
            <Input value={envB} onChange={(e) => setEnvB(e.target.value)} />
          </label>
        </div>

        {/* Variables Table */}
        <div className="flex flex-col gap-2 mt-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-faint">
              Environment Variable Pairs
            </span>
            <Button variant="ghost" size="sm" onClick={addVariable}>
              <Plus className="w-3.5 h-3.5 mr-1" /> Add Variable
            </Button>
          </div>

          <div className="border border-border rounded overflow-hidden">
            <div className="grid grid-cols-[140px_1fr_1fr_40px] bg-surface-low border-b border-border text-[10.5px] uppercase font-semibold text-text-faint p-2 tracking-wider">
              <div>Variable Name</div>
              <div>Env A Value</div>
              <div>Env B Value</div>
              <div>Secret</div>
            </div>

            {variables.map((v, i) => (
              <div
                key={i}
                className="grid grid-cols-[140px_1fr_1fr_40px] border-b border-border/40 p-2 items-center gap-2"
              >
                <Input
                  value={v.key}
                  onChange={(e) => updateVariable(i, 'key', e.target.value)}
                  placeholder="variable"
                />
                <Input
                  type={v.isSecret ? 'password' : 'text'}
                  value={v.valA}
                  onChange={(e) => updateVariable(i, 'valA', e.target.value)}
                  placeholder="Env A value"
                />
                <Input
                  type={v.isSecret ? 'password' : 'text'}
                  value={v.valB}
                  onChange={(e) => updateVariable(i, 'valB', e.target.value)}
                  placeholder="Env B value"
                />
                <button
                  type="button"
                  onClick={() => updateVariable(i, 'isSecret', !v.isSecret)}
                  title="Toggle secret masking"
                  className={`p-1.5 rounded flex items-center justify-center ${
                    v.isSecret ? 'text-accent bg-accent/10' : 'text-text-faint hover:text-text-muted'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-2">
          <Button variant="primary" onClick={onClose}>
            Save Environment Configuration
          </Button>
        </div>
      </div>
    </div>
  );
};
