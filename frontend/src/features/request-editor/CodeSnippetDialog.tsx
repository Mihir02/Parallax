import React, { useMemo, useState } from 'react';
import { RequestSpec } from '../../types/request';
import { EnvironmentEntity } from '../../types/environment';
import {
  SNIPPET_LANGUAGES,
  SnippetLanguage,
  generateSnippet,
  resolveRequestForExport,
} from './codegen';
import { Check, Copy, X } from 'lucide-react';

interface CodeSnippetDialogProps {
  isOpen: boolean;
  onClose: () => void;
  request: RequestSpec;
  environment: EnvironmentEntity | null;
}

/** Export the current request as a ready-to-run snippet in ten languages. */
export const CodeSnippetDialog: React.FC<CodeSnippetDialogProps> = ({
  isOpen,
  onClose,
  request,
  environment,
}) => {
  const [language, setLanguage] = useState<SnippetLanguage>('curl');
  const [copied, setCopied] = useState(false);

  const code = useMemo(() => {
    if (!isOpen) return '';
    try {
      return generateSnippet(language, resolveRequestForExport(request, environment));
    } catch (err: any) {
      return `// Could not generate snippet: ${String(err?.message ?? err)}`;
    }
  }, [isOpen, language, request, environment]);

  if (!isOpen) return null;

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface-container border border-outline-variant rounded-lg w-full max-w-3xl h-[70vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-outline-variant shrink-0">
          <h3 className="font-headline-md text-headline-md font-bold text-on-surface">
            Copy Request as Code
          </h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => void copy()}
              className="px-md py-[4px] rounded bg-primary-container text-on-primary-container hover:bg-primary font-label-md text-label-md transition-colors flex items-center gap-xs"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              onClick={onClose}
              aria-label="Close"
              className="text-on-surface-variant hover:text-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 min-h-0">
          {/* Language list */}
          <div className="w-36 shrink-0 border-r border-outline-variant bg-surface-container-low overflow-y-auto py-1">
            {SNIPPET_LANGUAGES.map((lang) => (
              <button
                key={lang.id}
                onClick={() => setLanguage(lang.id)}
                className={`w-full text-left px-3 py-1.5 font-label-md text-label-md transition-colors ${
                  language === lang.id
                    ? 'bg-secondary-container text-on-secondary-container font-bold border-l-2 border-primary'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high border-l-2 border-transparent'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>

          {/* Code preview */}
          <div className="flex-1 min-w-0 flex flex-col">
            <pre className="flex-1 overflow-auto m-0 p-4 font-mono text-xs leading-[18px] text-on-surface bg-surface-dim select-text whitespace-pre">
              {code}
            </pre>
            <div className="px-4 py-1.5 border-t border-outline-variant bg-surface-container-lowest text-[11px] font-body-sm text-on-surface-variant shrink-0">
              Variables and auth are resolved to their real values — treat the snippet as a
              secret if the request carries credentials.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
