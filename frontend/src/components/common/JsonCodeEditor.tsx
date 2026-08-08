import React, { useState, useMemo } from 'react';
import { ChevronRight, AlertCircle, Eye, EyeOff } from 'lucide-react';

interface JsonCodeEditorProps {
  label: string;
  value: string;
  onChange: (newValue: string) => void;
  onSaveLabel?: (newLabel: string) => void;
  badgeColor?: string;
  readOnly?: boolean;
}

export const JsonCodeEditor: React.FC<JsonCodeEditorProps> = ({
  label,
  value,
  onChange,
  onSaveLabel,
  badgeColor = 'bg-error',
  readOnly = false,
}) => {
  const [isEditingLabel, setIsEditingLabel] = useState(false);
  const [tempLabel, setTempLabel] = useState(label);
  const [collapsedLines, setCollapsedLines] = useState<Record<number, boolean>>({});

  // Validate JSON syntax inline
  const syntaxError = useMemo(() => {
    if (!value.trim()) return null;
    try {
      JSON.parse(value);
      return null;
    } catch (err: any) {
      const msg = err.message || 'Invalid JSON syntax';
      let lineNum: number | null = null;
      let colNum: number | null = null;

      // Extract line and column from standard V8 JSON parse error messages
      const lineMatch = msg.match(/at line (\d+) column (\d+)/i) || msg.match(/line (\d+) column (\d+)/i);
      if (lineMatch) {
        lineNum = parseInt(lineMatch[1], 10);
        colNum = parseInt(lineMatch[2], 10);
      } else {
        const posMatch = msg.match(/at position (\d+)/i);
        if (posMatch) {
          const pos = parseInt(posMatch[1], 10);
          const lines = value.slice(0, pos).split('\n');
          lineNum = lines.length;
          colNum = lines[lines.length - 1].length + 1;
        }
      }

      return {
        message: msg,
        line: lineNum,
        column: colNum,
      };
    }
  }, [value]);

  const lines = useMemo(() => value.split('\n'), [value]);

  // Identify collapsible lines (lines ending with '{' or '[')
  const collapsibleLineMap = useMemo(() => {
    const map: Record<number, { isStart: boolean; type: 'object' | 'array'; endLine: number }> = {};
    const stack: { lineIdx: number; char: '{' | '[' }[] = [];

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.endsWith('{') || trimmed.endsWith('{\r')) {
        stack.push({ lineIdx: idx, char: '{' });
      } else if (trimmed.endsWith('[') || trimmed.endsWith('[\r')) {
        stack.push({ lineIdx: idx, char: '[' });
      }

      if (trimmed.startsWith('}') || trimmed.startsWith('],') || trimmed.startsWith(']')) {
        const top = stack.pop();
        if (top) {
          map[top.lineIdx] = {
            isStart: true,
            type: top.char === '{' ? 'object' : 'array',
            endLine: idx,
          };
        }
      }
    });

    return map;
  }, [lines]);

  const toggleCollapse = (lineIdx: number) => {
    setCollapsedLines((prev) => ({
      ...prev,
      [lineIdx]: !prev[lineIdx],
    }));
  };

  const handleLabelKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (tempLabel.trim() && onSaveLabel) {
        onSaveLabel(tempLabel.trim());
      }
      setIsEditingLabel(false);
    } else if (e.key === 'Escape') {
      setTempLabel(label);
      setIsEditingLabel(false);
    }
  };

  const handleLabelBlur = () => {
    if (tempLabel.trim() && onSaveLabel) {
      onSaveLabel(tempLabel.trim());
    }
    setIsEditingLabel(false);
  };

  // Basic syntax highlighter helper for token coloring
  const renderHighlightedLine = (lineText: string) => {
    // Regex for matching keys, strings, numbers, booleans, null
    const keyMatch = lineText.match(/^(\s*)("[^"]+":)(\s*)(.*)$/);
    if (keyMatch) {
      const [, indent, keyStr, space, rest] = keyMatch;
      return (
        <span>
          {indent}
          <span className="text-secondary font-medium">{keyStr}</span>
          {space}
          {renderValueToken(rest)}
        </span>
      );
    }
    return renderValueToken(lineText);
  };

  const renderValueToken = (valStr: string) => {
    if (valStr.startsWith('"') && (valStr.endsWith('",') || valStr.endsWith('"'))) {
      return <span className="text-emerald-400">{valStr}</span>;
    }
    if (/^-?\d+(\.\d+)?(e[+-]?\d+)?,?$/i.test(valStr.trim())) {
      return <span className="text-sky-400">{valStr}</span>;
    }
    if (/^(true|false),?$/i.test(valStr.trim())) {
      return <span className="text-purple-400 font-semibold">{valStr}</span>;
    }
    if (/^null,?$/i.test(valStr.trim())) {
      return <span className="text-text-muted font-bold">{valStr}</span>;
    }
    return <span className="text-on-surface">{valStr}</span>;
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-surface border-r border-outline-variant last:border-r-0 overflow-hidden font-mono text-xs">
      {/* Editor Header & Label Editing */}
      <div className="h-9 flex items-center justify-between px-panel-padding border-b border-outline-variant bg-surface-dim select-none shrink-0">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full ${badgeColor}`}></span>
          {isEditingLabel && onSaveLabel ? (
            <input
              type="text"
              value={tempLabel}
              onChange={(e) => setTempLabel(e.target.value)}
              onKeyDown={handleLabelKeyDown}
              onBlur={handleLabelBlur}
              autoFocus
              className="bg-surface-container border border-primary px-1.5 py-0.5 rounded text-on-surface font-sans font-bold text-xs outline-none w-48"
            />
          ) : (
            <div
              onClick={() => onSaveLabel && setIsEditingLabel(true)}
              className={`flex items-center gap-1 font-sans font-bold text-xs text-on-surface hover:text-primary transition-colors cursor-pointer group ${
                onSaveLabel ? 'title="Click to rename"' : ''
              }`}
            >
              <span className="truncate">{label}</span>
              {onSaveLabel && (
                <span className="material-symbols-outlined text-[13px] text-text-faint group-hover:text-primary transition-colors">
                  edit
                </span>
              )}
            </div>
          )}
        </div>

        <span className="text-text-faint text-[10px] font-mono uppercase tracking-wider">JSON</span>
      </div>

      {/* Inline Parse Error Alert */}
      {syntaxError && (
        <div className="bg-error-container/20 border-b border-error/40 px-3 py-1.5 flex items-center gap-2 text-error font-sans text-xs shrink-0 select-text">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <div className="flex-1 font-mono text-[11px] truncate">
            <span className="font-bold font-sans uppercase tracking-wide mr-1">JSON Parse Error:</span>
            {syntaxError.line && syntaxError.column ? (
              <span className="font-semibold text-rose-300 mr-2">
                Line {syntaxError.line}, Col {syntaxError.column}
              </span>
            ) : null}
            <span>{syntaxError.message}</span>
          </div>
        </div>
      )}

      {/* Editor Body with Gutter & Highlighted Code */}
      <div className="flex-1 flex overflow-y-auto overflow-x-auto bg-surface leading-relaxed select-text font-mono text-xs">
        <textarea
          value={value}
          onChange={(e) => !readOnly && onChange(e.target.value)}
          readOnly={readOnly}
          className="w-full h-full p-3 font-mono text-xs bg-surface text-on-surface outline-none resize-none border-none leading-relaxed selection:bg-primary-container"
          spellCheck={false}
          placeholder="Paste or enter JSON document..."
        />
      </div>
    </div>
  );
};
