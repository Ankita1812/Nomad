'use client';

import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export function ThemeToggle({ compact = false, className = '' }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isLight = theme === 'light';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isLight ? 'Switch to dark theme' : 'Switch to light theme'}
      title={isLight ? 'Switch to serene night mode' : 'Switch to peaceful daylight mode'}
      className={`nomad-theme-toggle inline-flex items-center justify-center gap-2 rounded-xl border transition-all cursor-pointer ${
        compact ? 'h-9 w-9 p-0' : 'px-3 py-2 text-xs font-medium'
      } ${
        isLight
          ? 'border-sky-300/80 bg-white/85 text-slate-700 shadow-sm hover:border-teal-400 hover:bg-teal-50/90'
          : 'border-teal-400/25 bg-white/5 text-slate-200 hover:border-teal-300/50 hover:bg-teal-400/10'
      } ${className}`}
    >
      {isLight ? (
        <Moon className="h-4 w-4 text-sky-600" />
      ) : (
        <Sun className="h-4 w-4 text-amber-300" />
      )}
      {!compact && <span>{isLight ? 'Dark' : 'Light'}</span>}
    </button>
  );
}
