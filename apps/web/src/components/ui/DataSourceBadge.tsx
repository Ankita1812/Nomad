'use client';

import React from 'react';
import type { DataSource, VerificationStatus } from '@nomad/core';

interface DataSourceBadgeProps {
  source?: DataSource;
  status?: VerificationStatus;
}

export function DataSourceBadge({ source, status }: DataSourceBadgeProps) {
  if (source === 'demo') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-amber-300">
        Demo Sample
      </span>
    );
  }

  const resolvedStatus = status ?? 'manual';
  if (resolvedStatus === 'manual') {
    return null;
  }

  const labelMap: Record<Exclude<VerificationStatus, 'manual'>, { text: string; cls: string }> = {
    verified: {
      text: 'Verified',
      cls: 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300',
    },
    imported: {
      text: source === 'google_timeline' ? 'Google Timeline' : source === 'exif_photo' ? 'Photo EXIF' : 'Imported',
      cls: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-300',
    },
    estimated: {
      text: 'Estimated',
      cls: 'border-violet-400/30 bg-violet-400/10 text-violet-300',
    },
  };

  const badge = labelMap[resolvedStatus];

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider ${badge.cls}`}
    >
      {badge.text}
    </span>
  );
}
