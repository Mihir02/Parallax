/** Semantic text colors for HTTP methods, shared by the editor, tabs, tree and history. */
export const METHOD_CLASS: Record<string, string> = {
  GET: 'text-[#00c896]',
  POST: 'text-[#ff9f1c]',
  PUT: 'text-[#3b82f6]',
  PATCH: 'text-[#3b82f6]',
  DELETE: 'text-[#ff4d4d]',
  HEAD: 'text-on-surface-variant',
  OPTIONS: 'text-on-surface-variant',
};

export const methodClass = (method: string): string =>
  METHOD_CLASS[method.toUpperCase()] ?? 'text-on-surface-variant';

/** Compact display form used in narrow columns (DEL instead of DELETE). */
export const shortMethod = (method: string): string => {
  const m = method.toUpperCase();
  return m === 'DELETE' ? 'DEL' : m.slice(0, 5);
};
