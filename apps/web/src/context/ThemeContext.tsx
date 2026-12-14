'use client';

import React, { createContext, useContext, useEffect } from 'react';

export type ThemeMode = 'light';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  setTheme: () => {},
  toggleTheme: () => {},
});

function applyLightTheme() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = 'light';
  root.classList.remove('dark');
  root.classList.add('light');
  root.style.colorScheme = 'light';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    applyLightTheme();
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: 'light',
        setTheme: applyLightTheme,
        toggleTheme: applyLightTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
