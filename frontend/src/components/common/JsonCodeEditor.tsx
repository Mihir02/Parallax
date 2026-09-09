import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EditorState } from '@codemirror/state';
import {
  EditorView,
  drawSelection,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder as cmPlaceholder,
} from '@codemirror/view';
import {
  HighlightStyle,
  bracketMatching,
  foldGutter,
  foldKeymap,
  syntaxHighlighting,
} from '@codemirror/language';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { json } from '@codemirror/lang-json';
import { tags } from '@lezer/highlight';
import { AlertCircle, Check } from 'lucide-react';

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

/** Convert a character offset into 1-based line and column. */
export function offsetToLineColumn(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset).split('\n');
  return { line: before.length, column: before[before.length - 1].length + 1 };
}

/**
 * Byte offset of the first JSON syntax violation, or null when `text` parses.
 * `JSON.parse` is the authority on validity, but engines are inconsistent
 * about reporting *where* — current V8 emits a snippet with no offset at all.
 */
export function locateJsonError(text: string): number | null {
  let i = 0;

  const fail = (at: number): never => {
    throw at;
  };
  const ws = () => {
    while (
      i < text.length &&
      (text[i] === ' ' || text[i] === '\t' || text[i] === '\n' || text[i] === '\r')
    )
      i += 1;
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
      if (c < ' ') fail(i);
      i += 1;
    }
    fail(i);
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
    i += 1;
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
    i += 1;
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

/** Locate a JSON syntax error with line/column, whatever the engine reports. */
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

/* ------------------------------------------------- CodeMirror theming */

/** Stitch-token dark theme; selection is a soft translucent primary so the
 *  highlighted code stays readable (the old solid overlay washed it out). */
const parallaxTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#10131a',
      color: '#e1e2ec',
      fontSize: '12px',
      height: '100%',
    },
    '.cm-content': {
      fontFamily: "'JetBrains Mono', monospace",
      caretColor: '#adc6ff',
      padding: '8px 0',
    },
    '.cm-line': { padding: '0 12px' },
    '&.cm-focused': { outline: 'none' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#adc6ff' },
    '.cm-selectionBackground': { backgroundColor: 'rgba(77, 142, 255, 0.16) !important' },
    '&.cm-focused .cm-selectionBackground': {
      backgroundColor: 'rgba(77, 142, 255, 0.28) !important',
    },
    '.cm-selectionMatch': { backgroundColor: 'rgba(173, 198, 255, 0.12)' },
    '.cm-gutters': {
      backgroundColor: '#0b0e15',
      color: '#6b7183',
      border: 'none',
      borderRight: '1px solid #424754',
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: '11px',
    },
    '.cm-activeLineGutter': { backgroundColor: '#191b23', color: '#c2c6d6' },
    '.cm-foldGutter .cm-gutterElement': { cursor: 'pointer', color: '#8c909f' },
    '.cm-foldGutter .cm-gutterElement:hover': { color: '#adc6ff' },
    '.cm-foldPlaceholder': {
      backgroundColor: '#272a31',
      border: '1px solid #424754',
      color: '#c2c6d6',
      borderRadius: '4px',
      padding: '0 6px',
      margin: '0 2px',
    },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(173, 198, 255, 0.18)',
      outline: '1px solid rgba(173, 198, 255, 0.35)',
    },
    '.cm-placeholder': { color: '#5a5f6e', fontStyle: 'normal' },
    '.cm-scroller': { overflow: 'auto', lineHeight: '18px' },
  },
  { dark: true }
);

const parallaxHighlight = HighlightStyle.define([
  { tag: tags.propertyName, color: '#d0bcff', fontWeight: '500' },
  { tag: tags.string, color: '#34d399' },
  { tag: tags.number, color: '#38bdf8' },
  { tag: tags.bool, color: '#c084fc', fontWeight: '600' },
  { tag: tags.null, color: '#8c909f', fontWeight: '700' },
  { tag: [tags.punctuation, tags.separator, tags.bracket], color: '#8c909f' },
  { tag: tags.invalid, color: '#ffb4ab' },
]);

/**
 * Developer JSON editor built on CodeMirror 6: line numbers, syntax
 * highlighting, fold arrows in the gutter (editing keeps working while blocks
 * are folded), bracket matching, undo history, and parse errors with
 * line/column in a banner.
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
  const [lineCount, setLineCount] = useState(1);

  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const syntaxError = useMemo(() => findJsonError(value), [value]);

  useEffect(() => {
    if (!hostRef.current) return;

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        foldGutter({
          openText: '▾',
          closedText: '▸',
        }),
        highlightActiveLineGutter(),
        history(),
        drawSelection(),
        bracketMatching(),
        json(),
        syntaxHighlighting(parallaxHighlight),
        parallaxTheme,
        cmPlaceholder(placeholder),
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
        keymap.of([...defaultKeymap, ...historyKeymap, ...foldKeymap, indentWithTab]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
            setLineCount(update.state.doc.lines);
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;
    setLineCount(state.doc.lines);
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // The editor instance is created once; external value changes sync below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, placeholder]);

  // Sync external value changes (restore from history, Format button, …)
  // without disturbing the user's own typing.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
      setLineCount(view.state.doc.lines);
    }
  }, [value]);

  const commitLabel = () => {
    const trimmed = draftLabel.trim();
    if (trimmed && onSaveLabel) onSaveLabel(trimmed);
    else setDraftLabel(label);
    setIsEditingLabel(false);
  };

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
              onClick={() => {
                if (!onSaveLabel) return;
                setDraftLabel(label);
                setIsEditingLabel(true);
              }}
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

        <span className="text-on-surface-variant text-[10px] font-mono uppercase tracking-wider shrink-0">
          {lineCount} {lineCount === 1 ? 'line' : 'lines'}
        </span>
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

      {/* CodeMirror host */}
      <div ref={hostRef} className="flex-1 min-h-0 overflow-hidden" />
    </div>
  );
};
