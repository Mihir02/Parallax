import React, { useEffect, useRef, useState } from 'react';
import { KeyValue, emptyKeyValue } from '../../types/request';

interface KeyValueTableProps {
  rows: KeyValue[];
  onChange: (rows: KeyValue[]) => void;
  keyPlaceholder: string;
  emptyHint?: string;
}

type Field = 'key' | 'value' | 'description';

const FIELD_LABEL: Record<Field, string> = {
  key: 'Key',
  value: 'Value',
  description: 'Description',
};

/**
 * Editable key/value grid used for Params and Headers. A trailing blank row is
 * always rendered; typing into it promotes it to a real row and moves the caret
 * there, so continued typing lands in the same row rather than creating a new
 * one per keystroke.
 */
export const KeyValueTable: React.FC<KeyValueTableProps> = ({
  rows,
  onChange,
  keyPlaceholder,
  emptyHint,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [focusTarget, setFocusTarget] = useState<{ index: number; field: Field } | null>(null);

  useEffect(() => {
    if (!focusTarget || !containerRef.current) return;
    const selector = `[data-row="${focusTarget.index}"][data-field="${focusTarget.field}"]`;
    const el = containerRef.current.querySelector<HTMLInputElement>(selector);
    if (el) {
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
    }
    setFocusTarget(null);
  }, [focusTarget, rows]);

  const update = (index: number, field: keyof KeyValue, value: string | boolean) => {
    onChange(rows.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const promoteDraft = (field: Field, value: string) => {
    if (!value) return;
    onChange([...rows, { ...emptyKeyValue(), [field]: value }]);
    setFocusTarget({ index: rows.length, field });
  };

  const remove = (index: number) => onChange(rows.filter((_, i) => i !== index));

  const cellClass = (enabled: boolean, muted = false) =>
    `w-full bg-transparent border-none px-sm py-[6px] outline-none ${
      muted
        ? 'text-on-surface-variant'
        : enabled
          ? 'text-on-surface'
          : 'text-on-surface-variant/50 line-through'
    }`;

  return (
    <div className="p-panel-padding flex flex-col gap-2" ref={containerRef}>
      <div className="flex flex-col font-code-sm text-code-sm w-full border border-outline-variant rounded bg-surface-dim overflow-hidden">
        <div className="flex items-center border-b border-outline-variant text-on-surface-variant bg-surface-container-low px-sm py-[6px] uppercase tracking-wider text-[10px] font-bold">
          <div className="w-8 flex justify-center" />
          <div className="flex-1 border-r border-outline-variant px-sm">Key</div>
          <div className="flex-1 border-r border-outline-variant px-sm">Value</div>
          <div className="flex-1 px-sm">Description</div>
        </div>

        {rows.map((row, i) => (
          <div
            key={i}
            className="flex items-center border-b border-outline-variant hover:bg-surface-variant group"
          >
            <div className="w-8 flex justify-center">
              <input
                type="checkbox"
                checked={row.enabled}
                onChange={(e) => update(i, 'enabled', e.target.checked)}
                aria-label={`Enable ${row.key || 'row'}`}
                className="rounded border-outline-variant bg-surface-dim text-primary focus:ring-primary focus:ring-offset-0 w-3 h-3 cursor-pointer"
              />
            </div>

            {(['key', 'value', 'description'] as Field[]).map((field, fi) => (
              <div
                key={field}
                className={`flex-1 relative flex items-center ${
                  fi < 2 ? 'border-r border-outline-variant' : ''
                }`}
              >
                <input
                  data-row={i}
                  data-field={field}
                  className={cellClass(row.enabled, field === 'description')}
                  value={row[field]}
                  onChange={(e) => update(i, field, e.target.value)}
                  aria-label={FIELD_LABEL[field]}
                  spellCheck={false}
                />
                {field === 'description' && (
                  <button
                    onClick={() => remove(i)}
                    title="Remove row"
                    aria-label="Remove row"
                    className="opacity-0 group-hover:opacity-100 absolute right-sm text-on-surface-variant hover:text-error transition-opacity"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}

        {/* Draft row */}
        <div className="flex items-center text-on-surface-variant">
          <div className="w-8 flex justify-center" />
          {(['key', 'value', 'description'] as Field[]).map((field, fi) => (
            <div
              key={field}
              className={`flex-1 ${fi < 2 ? 'border-r border-outline-variant' : ''}`}
            >
              <input
                className="w-full bg-transparent border-none text-on-surface px-sm py-[6px] placeholder:text-outline outline-none"
                placeholder={field === 'key' ? keyPlaceholder : FIELD_LABEL[field]}
                value=""
                onChange={(e) => promoteDraft(field, e.target.value)}
                aria-label={`New ${field}`}
                spellCheck={false}
              />
            </div>
          ))}
        </div>
      </div>

      {emptyHint && rows.length === 0 && (
        <p className="font-body-sm text-body-sm text-on-surface-variant px-1">{emptyHint}</p>
      )}
    </div>
  );
};
