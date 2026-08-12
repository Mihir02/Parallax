import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrayMatchInfo, CandidateKeyInfo } from '../../types/diff';
import { Check, ChevronDown, Hash, ListOrdered, Shapes, Wand2 } from 'lucide-react';

interface IdentityKeyMenuProps {
  matchInfo: ArrayMatchInfo;
  onSelectOverride: (overrideKey: string) => void;
}

export const AUTO = '__auto__';
export const POSITION = '__position__';
export const SIMILARITY = '__similarity__';

/**
 * Which menu entry is currently in effect. In auto mode the engine still picks a
 * concrete strategy, but "Auto" stays the selected row so re-selecting a
 * specific one is always possible.
 */
export function selectedOptionId(matchInfo: ArrayMatchInfo): string {
  if (!matchInfo.manual) return AUTO;
  if (matchInfo.method === 'position') return POSITION;
  if (matchInfo.method === 'similarity') return SIMILARITY;
  return matchInfo.key ?? AUTO;
}

/**
 * Candidate keys the menu offers. The engine only returns candidates it scored,
 * and a manually chosen key can fall outside that set (or the set can shrink
 * once alignment changes) — merging the active key back in keeps the current
 * selection from vanishing from its own menu.
 */
export function menuCandidates(matchInfo: ArrayMatchInfo): CandidateKeyInfo[] {
  const candidates = [...(matchInfo.candidates ?? [])];
  const activeKey = matchInfo.method === 'key' ? matchInfo.key : null;

  if (activeKey && !candidates.some((c) => c.key === activeKey)) {
    candidates.unshift({ key: activeKey, score: 0, confidence: matchInfo.confidence });
  }
  return candidates;
}

export function badgeLabel(matchInfo: ArrayMatchInfo): string {
  if (matchInfo.method === 'key' && matchInfo.key) {
    return `matched by ${matchInfo.key} (${matchInfo.confidence}%)`;
  }
  if (matchInfo.method === 'position') return 'matched by position';
  if (matchInfo.method === 'similarity') return `matched by similarity (${matchInfo.confidence}%)`;
  if (matchInfo.method === 'value') return 'matched by value';
  return 'array match';
}

export const IdentityKeyMenu: React.FC<IdentityKeyMenuProps> = ({
  matchInfo,
  onSelectOverride,
}) => {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const selected = selectedOptionId(matchInfo);
  const candidates = useMemo(() => menuCandidates(matchInfo), [matchInfo]);

  const choose = (event: React.MouseEvent, id: string) => {
    event.stopPropagation();
    onSelectOverride(id);
    setOpen(false);
  };

  const option = (
    id: string,
    label: React.ReactNode,
    Icon: React.ComponentType<{ className?: string }>
  ) => {
    const isSelected = selected === id;
    return (
      <button
        key={id}
        type="button"
        onClick={(e) => choose(e, id)}
        aria-checked={isSelected}
        role="menuitemradio"
        className={`text-left px-2 py-1.5 rounded text-xs flex items-center justify-between gap-2 hover:bg-surface-container-high transition-colors ${
          isSelected
            ? 'text-primary font-bold bg-primary/10'
            : 'text-on-surface-variant font-normal'
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{label}</span>
        </span>
        {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
      </button>
    );
  };

  // Value-matched primitive arrays have no strategy to choose.
  if (matchInfo.method === 'value') {
    return (
      <span className="ml-2 px-1.5 py-0.5 rounded border border-outline-variant text-on-surface-variant font-mono text-[10px]">
        {badgeLabel(matchInfo)}
      </span>
    );
  }

  return (
    <div className="relative inline-block font-mono text-[10px] ml-2" ref={menuRef}>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Change how this array's elements are aligned"
        className={`px-1.5 py-0.5 rounded border inline-flex items-center gap-1 transition-colors ${
          matchInfo.confidence > 70
            ? 'border-primary/30 bg-primary/10 text-primary hover:bg-primary/20'
            : 'border-secondary/30 bg-secondary/10 text-secondary hover:bg-secondary/20'
        }`}
      >
        <span>{badgeLabel(matchInfo)}</span>
        <ChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          onClick={(e) => e.stopPropagation()}
          className="absolute top-full left-0 mt-1 z-50 bg-surface-container border border-outline-variant rounded-md shadow-2xl p-1 min-w-[248px] max-h-[320px] overflow-y-auto flex flex-col gap-0.5"
        >
          <div className="text-[9.5px] uppercase tracking-wider text-on-surface-variant px-2 py-1 font-body-md font-bold border-b border-outline-variant/40 mb-1">
            Array Identity Alignment Strategy
          </div>

          {option(AUTO, 'Auto (heuristic inference)', Wand2)}
          {option(POSITION, 'Align by position (index)', ListOrdered)}
          {option(SIMILARITY, 'Align by structural similarity', Shapes)}

          {candidates.length > 0 && (
            <div className="border-t border-outline-variant/40 pt-1 mt-1 flex flex-col gap-0.5">
              <div className="text-[9px] uppercase tracking-wider text-on-surface-variant px-2 py-0.5 font-body-md font-semibold">
                Candidate Properties
              </div>
              {candidates.map((c) =>
                option(
                  c.key,
                  <>
                    Align by property: <span className="font-bold">{c.key}</span> ({c.confidence}%)
                  </>,
                  Hash
                )
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
