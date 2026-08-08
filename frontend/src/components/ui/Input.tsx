import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  warn?: boolean;
}

export const Input: React.FC<InputProps> = ({ className, warn, ...props }) => {
  return (
    <input
      className={twMerge(
        clsx(
          'w-full bg-bg border border-border rounded px-2.5 py-1.5 font-mono text-xs text-text-primary outline-none transition-colors focus:border-accent/60 placeholder:text-text-faint',
          warn && 'border-diff-modified/60 text-diff-modified',
          className
        )
      )}
      spellCheck={false}
      {...props}
    />
  );
};
