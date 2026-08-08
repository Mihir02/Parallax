import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface MethodBadgeProps {
  method: string;
  className?: string;
}

export const METHOD_COLORS: Record<string, string> = {
  GET: '#46C97C',
  POST: '#E3B341',
  PUT: '#4CC2FF',
  PATCH: '#B18CFF',
  DELETE: '#F0625D',
  HEAD: '#8B96A8',
  OPTIONS: '#8B96A8',
};

export const MethodBadge: React.FC<MethodBadgeProps> = ({ method, className }) => {
  const m = method.toUpperCase();
  const color = METHOD_COLORS[m] || '#8B96A8';

  return (
    <span
      className={twMerge(
        clsx('font-mono text-[10px] font-bold w-10 shrink-0 uppercase', className)
      )}
      style={{ color }}
    >
      {m}
    </span>
  );
};
