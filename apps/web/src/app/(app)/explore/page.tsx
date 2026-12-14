'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function ExploreRedirectInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const qs = searchParams.toString();
    router.replace(qs ? `/universe?${qs}` : '/universe');
  }, [router, searchParams]);

  return null;
}

export default function ExploreRedirectPage() {
  return (
    <Suspense fallback={null}>
      <ExploreRedirectInner />
    </Suspense>
  );
}
