'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useNomad } from '@/context/NomadContext';

export default function RootEntryPage() {
  const router = useRouter();
  const { ready, hasVisitedBefore, dataset } = useNomad();

  useEffect(() => {
    if (!ready) return;
    if (hasVisitedBefore && dataset.profile.onboardingCompleted) {
      router.replace('/universe');
    } else {
      router.replace('/onboarding');
    }
  }, [ready, hasVisitedBefore, dataset.profile.onboardingCompleted, router]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#030712] text-center">
      <div className="h-16 w-16 rounded-full border-2 border-cyan-400/30 border-t-cyan-400 orbital-pulse" />
      <p className="font-display mt-4 text-sm tracking-[0.25em] text-cyan-300 uppercase">
        NOMAD · Initializing
      </p>
    </div>
  );
}
