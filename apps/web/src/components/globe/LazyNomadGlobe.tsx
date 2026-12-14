'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import type { NomadGlobeProps } from './NomadGlobe';

const DynamicGlobe = dynamic(
  () => import('./NomadGlobe').then((m) => m.NomadGlobe),
  {
    ssr: false,
    loading: () => (
      <div className="glass-panel flex h-[480px] w-full flex-col items-center justify-center rounded-3xl md:h-[580px]">
        <div className="h-24 w-24 rounded-full border-2 border-cyan-400/30 border-t-cyan-400 orbital-pulse" />
        <p className="font-mono-telemetry mt-4 text-xs uppercase tracking-[0.22em] text-cyan-300/80">
          Initializing Orbital Telemetry...
        </p>
      </div>
    ),
  }
);

export function LazyNomadGlobe(props: NomadGlobeProps) {
  return <DynamicGlobe {...props} />;
}
