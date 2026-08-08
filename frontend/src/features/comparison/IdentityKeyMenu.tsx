import React, { useState, useRef, useEffect } from 'react';
import { ArrayMatchInfo } from '../../types/diff';
import { ChevronDown, Check } from 'lucide-react';

interface IdentityKeyMenuProps {
  nodeId: string;
  matchInfo: ArrayMatchInfo;
  onSelectOverride: (overrideKey: string) => void;
}

export const IdentityKeyMenu: React.FC<IdentityKeyMenuProps> = ({
  nodeId,
  matchInfo,
  onSelectOverride,
}) => {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isAuto = !matchInfo.manual;
  const isPosition = matchInfo.method === 'position';
  const isSimilarity = matchInfo.method === 'similarity';

  const getBadgeLabel = () => {
    if (matchInfo.method === 'key' && matchInfo.key) {
      return `matched by ${matchInfo.key} (${matchInfo.confidence}%)`;
    }
    if (matchInfo.method === 'position') return 'matched by position';
    if (matchInfo.method === 'similarity') return `matched by similarity (${matchInfo.confidence}%)`;
    return 'array match';
  };

  const handleSelect = (e: React.MouseEvent, override: string) => {
    e.stopPropagation();
    onSelectOverride(override);
    setOpen(false);
  };

  return (
    <div className="relative inline-block font-mono text-[10px] ml-2" ref={menuRef}>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`px-1.5 py-0.5 rounded border inline-flex items-center gap-1 transition-colors ${
          matchInfo.confidence > 70
            ? 'border-primary/30 bg-primary/10 text-primary hover:bg-primary/20'
            : 'border-diff-modified/30 bg-diff-modified/10 text-diff-modified hover:bg-diff-modified/20'
        }`}
      >
        <span>{getBadgeLabel()}</span>
        <ChevronDown className="w-3 h-3" />
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-full left-0 mt-1 z-50 bg-surface-container border border-outline-variant rounded-md shadow-2xl p-1 min-w-[220px] flex flex-col gap-0.5"
        >
          <div className="text-[9.5px] uppercase tracking-wider text-text-faint px-2 py-1 font-sans font-bold border-b border-outline-variant/40 mb-1">
            Array Identity Alignment Strategy
          </div>

          {/* Auto Strategy */}
          <button
            type="button"
            onClick={(e) => handleSelect(e, '__auto__')}
            className={`text-left px-2 py-1.5 rounded text-xs flex items-center justify-between hover:bg-surface-container-high transition-colors ${
              isAuto ? 'text-primary font-bold bg-primary/10' : 'text-on-surface-variant font-normal'
            }`}
          >
            <span>Auto (heuristic inference)</span>
            {isAuto && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
          </button>

          {/* Position Strategy */}
          <button
            type="button"
            onClick={(e) => handleSelect(e, '__position__')}
            className={`text-left px-2 py-1.5 rounded text-xs flex items-center justify-between hover:bg-surface-container-high transition-colors ${
              isPosition && matchInfo.manual ? 'text-primary font-bold bg-primary/10' : 'text-on-surface-variant font-normal'
            }`}
          >
            <span>Align by position (index)</span>
            {isPosition && matchInfo.manual && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
          </button>

          {/* Structural Similarity Strategy */}
          <button
            type="button"
            onClick={(e) => handleSelect(e, '__similarity__')}
            className={`text-left px-2 py-1.5 rounded text-xs flex items-center justify-between hover:bg-surface-container-high transition-colors ${
              isSimilarity && matchInfo.manual ? 'text-primary font-bold bg-primary/10' : 'text-on-surface-variant font-normal'
            }`}
          >
            <span>Align by structural similarity</span>
            {isSimilarity && matchInfo.manual && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
          </button>

          {/* Candidate Key Strategies */}
          {matchInfo.candidates && matchInfo.candidates.length > 0 && (
            <div className="border-t border-outline-variant/40 pt-1 mt-1 flex flex-col gap-0.5">
              <div className="text-[9px] uppercase tracking-wider text-text-faint px-2 py-0.5 font-sans font-semibold">
                Candidate Properties
              </div>
              {matchInfo.candidates.map((c) => {
                const isSelected = matchInfo.key === c.key && matchInfo.manual;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={(e) => handleSelect(e, c.key)}
                    className={`text-left px-2 py-1.5 rounded text-xs flex items-center justify-between hover:bg-surface-container-high transition-colors ${
                      isSelected ? 'text-primary font-bold bg-primary/10' : 'text-on-surface-variant font-normal'
                    }`}
                  >
                    <span>
                      Align by property: <span className="font-bold">{c.key}</span> ({c.confidence}%)
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
