import React, { useCallback, useMemo, useRef, useState } from 'react';
import { AlertCircle, ChevronRight, Check } from 'lucide-react';

interface JsonCodeEditorProps {
  label: string;
  value: string;
  onChange: (newValue: string) => void;
  onSaveLabel?: (newLabel: string) => void;
  badgeColor?: string;
  readOnly?: boolean;
  placeholder?: string;
}

export interface JsonParseError {
  message: string;
  line: number | null;
  column: number | null;
}

/**
 * Byte offset of the first JSON syntax violation, or null when `text` parses.
 *
 * `JSON.parse` is the authority on validity, but engines are inconsistent about
 * reporting *where* the failure is — current V8 emits a quoted snippet with no
 * offset at all. This scanner exists purely to recover that offset so the editor
 * can point at a line and column.
 */
export function locateJsonError(text: string): number | null {
  let i = 0;

  const fail = (at: number): never => {
    throw at;
  };
  const ws = () => {
    while (i < text.length && (text[i] === ' ' || text[i] === '\t' || text[i] === '\n' || text[i] === '\r')) i += 1;
  };

  const literal = (word: string) => {
    if (text.startsWith(word, i)) i += word.length;
    else fail(i);
  };

  const string = () => {
    if (text[i] !== '"') fail(i);
    i += 1;
    while (i < text.length) {
      const c = text[i];
      if (c === '"') {
        i += 1;
        return;
      }
      if (c === '\\') {
        const esc = text[i + 1];
        if (esc === undefined) fail(i);
        if (esc === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) fail(i);
          i += 6;
        } else if ('"\\/bfnrt'.includes(esc)) {
          i += 2;
        } else {
          fail(i + 1);
        }
        continue;
      }
      // Raw control characters are not allowed inside JSON strings.
      if (c < ' ') fail(i);
      i += 1;
    }
    fail(i); // unterminated
  };

  const number = () => {
    const start = i;
    if (text[i] === '-') i += 1;
    if (text[i] === '0') i += 1;
    else if (text[i] >= '1' && text[i] <= '9') while (text[i] >= '0' && text[i] <= '9') i += 1;
    else fail(i);
    if (text[i] === '.') {
      i += 1;
      if (!(text[i] >= '0' && text[i] <= '9')) fail(i);
      while (text[i] >= '0' && text[i] <= '9') i += 1;
    }
    if (text[i] === 'e' || text[i] === 'E') {
      i += 1;
      if (text[i] === '+' || text[i] === '-') i += 1;
      if (!(text[i] >= '0' && text[i] <= '9')) fail(i);
      while (text[i] >= '0' && text[i] <= '9') i += 1;
    }
    if (i === start) fail(i);
  };

  const value = () => {
    ws();
    const c = text[i];
    if (c === undefined) fail(i);
    if (c === '"') return string();
    if (c === '{') return object();
    if (c === '[') return array();
    if (c === 't') return literal('true');
    if (c === 'f') return literal('false');
    if (c === 'n') return literal('null');
    if (c === '-' || (c >= '0' && c <= '9')) return number();
    return fail(i);
  };

  const array = () => {
    i += 1; // '['
    ws();
    if (text[i] === ']') {
      i += 1;
      return;
    }
    for (;;) {
      value();
      ws();
      if (text[i] === ',') {
        i += 1;
        ws();
        continue;
      }
      if (text[i] === ']') {
        i += 1;
        return;
      }
      fail(i);
    }
  };

  const object = () => {
    i += 1; // '{'
    ws();
    if (text[i] === '}') {
      i += 1;
      return;
    }
    for (;;) {
      ws();
      string();
      ws();
      if (text[i] !== ':') fail(i);
      i += 1;
      value();
      ws();
      if (text[i] === ',') {
        i += 1;
        continue;
      }
      if (text[i] === '}') {
        i += 1;
        return;
      }
      fail(i);
    }
  };

  try {
    value();
    ws();
    if (i < text.length) return i;
    return null;
  } catch (at) {
    return typeof at === 'number' ? Math.min(at, text.length) : 0;
  }
}

/** Convert a character offset into 1-based line and column. */
export function offsetToLineColumn(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset).split('\n');
  return { line: before.length, column: before[before.length - 1].length + 1 };
}

/**
 * Locate a JSON syntax error. `JSON.parse` decides validity and supplies the
 * message; the position comes from whichever source has it — the message
 * itself, or the scanner above when the engine omits it.
 */
export function findJsonError(text: string): JsonParseError | null {
  if (!text.trim()) return null;
  try {
    JSON.parse(text);
    return null;
  } catch (err: any) {
    const message: string = err?.message ?? 'Invalid JSON syntax';

    const lineCol = message.match(/line (\d+) column (\d+)/i);
    if (lineCol) {
      return { message, line: parseInt(lineCol[1], 10), column: parseInt(lineCol[2], 10) };
    }

    const posMatch = message.match(/position (\d+)/i);
    if (posMatch) {
      const pos = Math.min(parseInt(posMatch[1], 10), text.length);
      return { message, ...offsetToLineColumn(text, pos) };
    }

    const scanned = locateJsonError(text);
    if (scanned !== null) {
      return { message, ...offsetToLineColumn(text, scanned) };
    }

    return { message, line: null, column: null };
  }
}

type FoldMap = Map<number, number>;

/**
 * Map each block-opening line to its closing line by tracking bracket depth
 * outside of string literals. Operates on the raw text so it stays correct for
 * documents the JSON parser would reject.
 */
export function computeFolds(lines: string[]): FoldMap {
  const folds: FoldMap = new Map();
  const stack: number[] = [];
  let inString = false;
  let escaped = false;

  lines.forEach((line, index) => {
    let openedHere = false;
    for (const ch of line) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        if (inString) escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (inString) continue;

      if (ch === '{' || ch === '[') {
        stack.push(index);
        openedHere = true;
      } else if (ch === '}' || ch === ']') {
        const start = stack.pop();
        // Only fold multi-line blocks; `{}` on one line has nothing to hide.
        if (start !== undefined && start < index) folds.set(start, index);
      }
    }
    // Silence unused-var lint while keeping the loop readable.
    void openedHere;
  });

  return folds;
}

type TokenKind = 'key' | 'string' | 'number' | 'boolean' | 'null' | 'punct' | 'plain';

interface Token {
  text: string;
  kind: TokenKind;
}

const TOKEN_CLASS: Record<TokenKind, string> = {
  key: 'text-secondary',
  string: 'text-emerald-400',
  number: 'text-sky-400',
  boolean: 'text-purple-400',
  null: 'text-on-surface-variant',
  punct: 'text-on-surface-variant',
  plain: 'text-on-surface',
};

/**
 * Tokenize one line of JSON. A string followed by `:` is a key; everything else
 * is classified by literal shape. Line-local, so it is cheap enough to run per
 * visible row.
 */
export function tokenizeJsonLine(line: string): Token[] {
  const tokens: Token[] = [];
  const pattern = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false)\b|\b(null)\b|([{}[\],:])/g;

  let lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = pattern.exec(line)) !== null) {
    if (m.index > lastIndex) {
      tokens.push({ text: line.slice(lastIndex, m.index), kind: 'plain' });
    }
    if (m[1] !== undefined) {
      tokens.push({ text: m[1], kind: m[2] ? 'key' : 'string' });
      if (m[2]) tokens.push({ text: m[2], kind: 'punct' });
    } else if (m[3] !== undefined) {
      tokens.push({ text: m[3], kind: 'number' });
    } else if (m[4] !== undefined) {
      tokens.push({ text: m[4], kind: 'boolean' });
    } else if (m[5] !== undefined) {
      tokens.push({ text: m[5], kind: 'null' });
    } else if (m[6] !== undefined) {
      tokens.push({ text: m[6], kind: 'punct' });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push({ text: line.slice(lastIndex), kind: 'plain' });
  }
  return tokens;
}

/** Beyond this, syntax highlighting is dropped to keep typing responsive. */
const HIGHLIGHT_LINE_BUDGET = 4000;

/**
 * A developer JSON editor: a transparent textarea layered over a highlighted,
 * line-numbered render of the same text. Both layers share font metrics so the
 * caret lines up with the painted tokens.
 */
export const JsonCodeEditor: React.FC<JsonCodeEditorProps> = ({
  label,
  value,
  onChange,
  onSaveLabel,
  badgeColor = 'bg-error',
  readOnly = false,
  placeholder = 'Paste or enter a JSON document...',
}) => {
  const [isEditingLabel, setIsEditingLabel] = useState(false);
  const [draftLabel, setDraftLabel] = useState(label);
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const syntaxError = useMemo(() => findJsonError(value), [value]);
  const lines = useMemo(() => value.split('\n'), [value]);
  const folds = useMemo(() => computeFolds(lines), [lines]);
  const highlightEnabled = lines.length <= HIGHLIGHT_LINE_BUDGET;

  /** Lines hidden inside a collapsed block. */
  const hiddenLines = useMemo(() => {
    const hidden = new Set<number>();
    collapsed.forEach((start) => {
      const end = folds.get(start);
      if (end === undefined) return;
      for (let i = start + 1; i <= end; i += 1) hidden.add(i);
    });
    return hidden;
  }, [collapsed, folds]);

  const toggleFold = useCallback((line: number) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      return next;
    });
  }, []);

  // A textarea cannot hide lines, so while any block is folded the pane shows
  // the painted layer alone and editing resumes once everything is expanded.
  const isFolded = collapsed.size > 0;
  const expandAll = useCallback(() => setCollapsed(new Set()), []);

  const syncScroll = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  }, []);

  const commitLabel = () => {
    const trimmed = draftLabel.trim();
    if (trimmed && onSaveLabel) onSaveLabel(trimmed);
    else setDraftLabel(label);
    setIsEditingLabel(false);
  };

  const beginLabelEdit = () => {
    if (!onSaveLabel) return;
    setDraftLabel(label);
    setIsEditingLabel(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Tab indents instead of leaving the editor.
    if (e.key === 'Tab') {
      e.preventDefault();
      const ta = e.currentTarget;
      const { selectionStart, selectionEnd } = ta;
      const next = `${value.slice(0, selectionStart)}  ${value.slice(selectionEnd)}`;
      onChange(next);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = selectionStart + 2;
      });
    }
  };

  const errorLine = syntaxError?.line ?? null;

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-surface border-r border-outline-variant last:border-r-0 overflow-hidden">
      {/* Header: inline-renamable label */}
      <div className="h-9 flex items-center justify-between px-panel-padding border-b border-outline-variant bg-surface-dim select-none shrink-0">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${badgeColor}`} />
          {isEditingLabel ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={draftLabel}
                onChange={(e) => setDraftLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitLabel();
                  if (e.key === 'Escape') {
                    setDraftLabel(label);
                    setIsEditingLabel(false);
                  }
                }}
                onBlur={commitLabel}
                autoFocus
                aria-label="Input label"
                className="bg-surface-container border border-primary px-1.5 py-0.5 rounded text-on-surface font-body-md text-xs font-bold outline-none w-48"
              />
              <Check className="w-3.5 h-3.5 text-primary" />
            </div>
          ) : (
            <button
              type="button"
              onClick={beginLabelEdit}
              disabled={!onSaveLabel}
              title={onSaveLabel ? 'Click to rename this input' : undefined}
              className="flex items-center gap-1 font-body-md text-xs font-bold text-on-surface hover:text-primary transition-colors group disabled:hover:text-on-surface disabled:cursor-default min-w-0"
            >
              <span className="truncate">{label}</span>
              {onSaveLabel && (
                <span className="material-symbols-outlined text-[13px] text-on-surface-variant group-hover:text-primary transition-colors">
                  edit
                </span>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isFolded && (
            <button
              type="button"
              onClick={expandAll}
              className="px-1.5 py-0.5 rounded border border-primary/40 bg-primary/10 text-primary text-[10px] font-mono hover:bg-primary/20 transition-colors"
              title="Expand all blocks to resume editing"
            >
              {collapsed.size} folded &middot; expand all
            </button>
          )}
          <span className="text-on-surface-variant text-[10px] font-mono uppercase tracking-wider">
            {lines.length} {lines.length === 1 ? 'line' : 'lines'}
          </span>
        </div>
      </div>

      {/* Parse error with line/column */}
      {syntaxError && (
        <div className="bg-error-container/20 border-b border-error/40 px-3 py-1.5 flex items-start gap-2 text-error shrink-0 select-text">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <div className="flex-1 font-mono text-[11px] min-w-0">
            <span className="font-body-md font-bold uppercase tracking-wide mr-1">
              JSON Parse Error:
            </span>
            {syntaxError.line !== null && syntaxError.column !== null && (
              <span className="font-semibold text-error mr-2">
                Line {syntaxError.line}, Col {syntaxError.column}
              </span>
            )}
            <span className="opacity-90 break-words">{syntaxError.message}</span>
          </div>
        </div>
      )}

      {/* Editor body: gutter + painted layer + transparent textarea */}
      <div className="flex-1 flex min-h-0 relative font-mono text-xs leading-[18px]">
        {/* Gutter */}
        <div
          ref={gutterRef}
          className="w-[52px] shrink-0 overflow-hidden bg-surface-container-lowest border-r border-outline-variant select-none"
        >
          <div className="py-2">
            {lines.map((_, i) => {
              if (hiddenLines.has(i)) return null;
              const foldEnd = folds.get(i);
              const isCollapsed = collapsed.has(i);
              return (
                <div
                  key={i}
                  className={`h-[18px] flex items-center justify-end gap-0.5 pr-1.5 ${
                    errorLine === i + 1 ? 'bg-error/20' : ''
                  }`}
                >
                  {foldEnd !== undefined ? (
                    <button
                      type="button"
                      onClick={() => toggleFold(i)}
                      title={isCollapsed ? 'Expand block' : 'Collapse block'}
                      aria-label={isCollapsed ? 'Expand block' : 'Collapse block'}
                      className="text-on-surface-variant hover:text-primary transition-colors"
                    >
                      <ChevronRight
                        className={`w-3 h-3 transition-transform ${isCollapsed ? '' : 'rotate-90'}`}
                      />
                    </button>
                  ) : (
                    <span className="w-3" />
                  )}
                  <span
                    className={`tabular-nums ${
                      errorLine === i + 1 ? 'text-error font-bold' : 'text-on-surface-variant/60'
                    }`}
                  >
                    {i + 1}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Code area */}
        <div className="flex-1 relative min-w-0">
          <div
            ref={highlightRef}
            aria-hidden="true"
            className="absolute inset-0 overflow-hidden py-2 px-3 whitespace-pre"
          >
            {lines.map((line, i) => {
              if (hiddenLines.has(i)) return null;
              const isCollapsed = collapsed.has(i);
              return (
                <div
                  key={i}
                  className={`h-[18px] ${errorLine === i + 1 ? 'bg-error/15 -mx-3 px-3' : ''}`}
                >
                  {highlightEnabled ? (
                    tokenizeJsonLine(line).map((t, j) => (
                      <span key={j} className={TOKEN_CLASS[t.kind]}>
                        {t.text}
                      </span>
                    ))
                  ) : (
                    <span className="text-on-surface">{line}</span>
                  )}
                  {isCollapsed && (
                    <span className="ml-1 px-1.5 rounded bg-surface-container-high text-on-surface-variant text-[10px]">
                      &#8230; {(folds.get(i) ?? i) - i} lines
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {isFolded ? (
            <div
              className="absolute inset-0 overflow-auto cursor-default"
              onScroll={(e) => {
                if (highlightRef.current) {
                  highlightRef.current.scrollTop = e.currentTarget.scrollTop;
                  highlightRef.current.scrollLeft = e.currentTarget.scrollLeft;
                }
                if (gutterRef.current) gutterRef.current.scrollTop = e.currentTarget.scrollTop;
              }}
            >
              {/* Spacer that gives the folded view the same scroll extent. */}
              <div style={{ height: (lines.length - hiddenLines.size) * 18 + 16 }} />
            </div>
          ) : (
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onScroll={syncScroll}
              onKeyDown={handleKeyDown}
              readOnly={readOnly}
              spellCheck={false}
              wrap="off"
              aria-label={`${label} JSON`}
              placeholder={placeholder}
              className={`absolute inset-0 w-full h-full py-2 px-3 bg-transparent resize-none outline-none border-none font-mono text-xs leading-[18px] whitespace-pre overflow-auto caret-primary selection:bg-primary/30 placeholder:text-on-surface-variant/50 ${
                // The painted layer supplies the colours; the raw text stays
                // visible when highlighting is off for very large documents.
                highlightEnabled ? 'text-transparent' : 'text-on-surface'
              }`}
            />
          )}
        </div>
      </div>
    </div>
  );
};
