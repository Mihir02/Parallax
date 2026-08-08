import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'secondary',
  size = 'md',
  disabled,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-medium transition-colors focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed rounded';
  
  const variants = {
    primary: 'bg-accent-primary text-black font-semibold hover:brightness-110 active:brightness-95 border border-accent-primary',
    secondary: 'bg-surface text-text-muted hover:text-text-primary border border-border hover:border-border-highlight',
    ghost: 'bg-transparent text-text-muted hover:text-text-primary hover:bg-surface-container-high',
    danger: 'bg-diff-removed/20 text-diff-removed border border-diff-removed/40 hover:bg-diff-removed/30',
  };

  const sizes = {
    sm: 'text-xs px-2.5 py-1 text-[11px]',
    md: 'text-xs px-3 py-1.5',
    lg: 'text-sm px-4 py-2',
  };

  return (
    <button
      className={twMerge(clsx(baseStyles, variants[variant], sizes[size], className))}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
};
