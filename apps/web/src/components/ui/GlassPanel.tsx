'use client';

import React from 'react';

interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  glow?: boolean;
  children: React.ReactNode;
}

export function GlassPanel({
  glow = false,
  className = '',
  children,
  ...rest
}: GlassPanelProps) {
  return (
    <div
      className={`${glow ? 'glass-panel-glow' : 'glass-panel'} rounded-2xl ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
