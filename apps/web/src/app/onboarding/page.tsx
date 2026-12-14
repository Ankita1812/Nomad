'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  createDemoTravelDataset,
  type Destination,
  type Journey,
} from '@nomad/core';
import {
  ArrowRight,
  CheckCircle2,
  Globe2,
  Sparkles,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { LazyNomadGlobe } from '@/components/globe/LazyNomadGlobe';
import { MetricCounter } from '@/components/ui/MetricCounter';
import { GlassPanel } from '@/components/ui/GlassPanel';

type Step = 1 | 3 | 4;

function OnboardingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialStage = searchParams.get('stage');

  const {
    dataset,
    statistics,
    coverage,
    personality,
    completeOnboarding,
  } = useNomad();

  const [step, setStep] = useState<Step>(initialStage === 'processing' ? 3 : 1);
  const [processingStage, setProcessingStage] = useState(0);
  const demoPreview = useMemo(() => createDemoTravelDataset(), []);

  useEffect(() => {
    if (initialStage === 'processing') {
      setStep(3);
    }
  }, [initialStage]);

  useEffect(() => {
    if (step !== 3) return;
    setProcessingStage(0);
    const timers = [
      setTimeout(() => setProcessingStage(1), 450),
      setTimeout(() => setProcessingStage(2), 1150),
      setTimeout(() => setProcessingStage(3), 1850),
      setTimeout(() => setProcessingStage(4), 2550),
      setTimeout(() => setStep(4), 3200),
    ];
    return () => timers.forEach(clearTimeout);
  }, [step]);

  const handleEnterUniverse = () => {
    completeOnboarding(dataset.profile.isDemoActive);
    router.push('/universe');
  };

  // Progressive subsets for Step 3 animation
  const activeDests: Destination[] =
    step === 3
      ? dataset.destinations.slice(
          0,
          Math.max(1, Math.ceil((dataset.destinations.length * Math.min(4, processingStage)) / 4))
        )
      : dataset.destinations;
  const activeJourneys: Journey[] =
    step === 3 && processingStage >= 2
      ? dataset.journeys.slice(
          0,
          Math.max(1, Math.ceil((dataset.journeys.length * Math.max(1, processingStage - 1)) / 3))
        )
      : step === 3
      ? []
      : dataset.journeys;

  const travelerDisplay = dataset.profile.travelerName || dataset.profile.displayName;

  return (
    <div className="relative min-h-dvh overflow-hidden text-slate-100">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col justify-center px-4 py-8 sm:px-8">
        <AnimatePresence mode="wait">
          {/* SCREEN 1: WELCOME */}
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.45 }}
              className="grid items-center gap-8 lg:grid-cols-12"
            >
              <div className="space-y-6 lg:col-span-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-teal-400/35 bg-gradient-to-r from-teal-400/15 to-cyan-400/15 px-3.5 py-1.5 text-xs font-medium tracking-[0.2em] text-teal-200 uppercase">
                  <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                  <span>NOMAD · Personal Travel Identity</span>
                </div>
                <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
                  Your world is{' '}
                  <span className="bg-gradient-to-r from-teal-300 via-cyan-300 to-rose-400 bg-clip-text text-transparent">
                    bigger
                  </span>{' '}
                  than you think.
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                  Every flight, every road trip, every city you&apos;ve explored. Let&apos;s bring
                  your travel story to life.
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Link
                    href="/signup"
                    className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-teal-300 via-cyan-400 to-blue-500 px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-[0_0_34px_rgba(45,212,191,0.35)] transition hover:brightness-110"
                  >
                    <span>Discover My Travel Universe</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                <p className="text-xs text-slate-400">
                  Already have an account?{' '}
                  <Link
                    href="/login"
                    className="font-semibold text-teal-300 underline-offset-4 hover:underline"
                  >
                    Log In
                  </Link>
                </p>
              </div>

              <div className="lg:col-span-6">
                <LazyNomadGlobe
                  destinations={demoPreview.destinations}
                  journeys={demoPreview.journeys}
                  touristSpots={demoPreview.touristSpots}
                  heightClassName="h-[360px] sm:h-[460px] lg:h-[520px]"
                  interactive={false}
                />
              </div>
            </motion.div>
          )}

          {/* SCREEN 3: TRAVEL DATA PROCESSING */}
          {step === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid items-center gap-8 lg:grid-cols-12"
            >
              <div className="space-y-6 lg:col-span-5">
                <p className="font-mono-telemetry text-xs uppercase tracking-[0.24em] text-teal-300">
                  Calibrating Orbital Matrix...
                </p>
                <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
                  Igniting Your Travel Universe
                </h1>
                <div className="space-y-3">
                  {[
                    { idx: 1, label: 'Materializing 3D Earth & locking your protected Home Base' },
                    { idx: 2, label: 'Mapping planetary coordinates & time zone grid' },
                    { idx: 3, label: 'Highlighting sovereign country boundaries' },
                    { idx: 4, label: 'Generating your Explorer Identity & mission telemetry' },
                  ].map((item) => {
                    const done = processingStage >= item.idx;
                    return (
                      <div
                        key={item.idx}
                        className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-xs transition ${
                          done
                            ? 'border-teal-400/40 bg-teal-400/10 text-teal-100'
                            : 'border-white/10 bg-white/[0.02] text-slate-500'
                        }`}
                      >
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            done ? 'text-teal-300' : 'text-slate-600'
                          }`}
                        />
                        <span>{item.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="lg:col-span-7">
                <LazyNomadGlobe
                  destinations={activeDests}
                  journeys={activeJourneys}
                  touristSpots={dataset.touristSpots}
                  showCountries={processingStage >= 3}
                  heightClassName="h-[380px] sm:h-[480px]"
                  interactive={false}
                />
              </div>
            </motion.div>
          )}

          {/* SCREEN 4: THE BIG REVEAL */}
          {step === 4 && (
            <motion.div
              key="step-4"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5 }}
              className="space-y-8 text-center"
            >
              <div className="space-y-3">
                {dataset.profile.isDemoActive ? (
                  <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-3.5 py-1 text-xs font-medium text-amber-200">
                    Illustrative Demo Universe · Sample Data
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/40 bg-teal-400/10 px-3.5 py-1 text-xs font-medium text-teal-200">
                    @{dataset.socialProfile.username} · {dataset.profile.email}
                  </span>
                )}
                <p className="font-mono-telemetry text-xs uppercase tracking-[0.28em] text-cyan-300">
                  Identity Transmission Ready
                </p>
                <h1 className="font-display text-4xl font-bold uppercase tracking-tight text-white sm:text-5xl">
                  Welcome, {travelerDisplay}. You&apos;re a{' '}
                  <span className="bg-gradient-to-r from-teal-300 via-cyan-300 to-rose-400 bg-clip-text text-transparent">
                    {personality.title}
                  </span>
                  .
                </h1>
                <p className="mx-auto max-w-xl text-sm text-slate-300 sm:text-base">
                  {dataset.profile.isDemoActive
                    ? personality.description
                    : `Your protected home base (${dataset.profile.homeCityName ?? 'Earth'}) is lit on the globe. Log your journeys and link tourist spots inside My Timeline.`}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Cities Lit', value: statistics.citiesVisited, suffix: '', accent: 'text-teal-300' },
                  { label: 'Countries Visited', value: coverage.countriesVisited, suffix: '', accent: 'text-cyan-300' },
                  { label: 'Kilometres Travelled', value: Math.round(statistics.totalDistanceKm), suffix: ' km', accent: 'text-rose-300' },
                  { label: 'Flight Hours', value: statistics.flightHours, decimals: 1, suffix: ' hrs', accent: 'text-amber-300' },
                  { label: 'Road Distance', value: Math.round(statistics.totalRoadDistanceKm), suffix: ' km', accent: 'text-emerald-300' },
                  { label: 'Journeys Logged', value: statistics.numberOfJourneys, suffix: '', accent: 'text-blue-300' },
                  { label: 'Continents Explored', value: coverage.continentsExplored, suffix: ' / 7', accent: 'text-violet-300' },
                  { label: 'Around Earth', value: statistics.earthCircumferences, decimals: 2, suffix: '×', accent: 'text-teal-300' },
                ].map((stat, idx) => (
                  <motion.div
                    key={stat.label}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.08 * idx }}
                  >
                    <GlassPanel glow={idx === 0 || idx === 2} className="p-5 text-left">
                      <p className="text-xs uppercase tracking-wider text-slate-400">
                        {stat.label}
                      </p>
                      <p className={`mt-2 text-3xl font-bold ${stat.accent}`}>
                        <MetricCounter
                          value={stat.value}
                          decimals={stat.decimals ?? 0}
                          suffix={stat.suffix}
                        />
                      </p>
                    </GlassPanel>
                  </motion.div>
                ))}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleEnterUniverse}
                  className="inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-teal-300 via-cyan-400 to-rose-400 px-8 py-4 text-base font-bold text-slate-950 shadow-[0_0_40px_rgba(45,212,191,0.38)] transition hover:brightness-110"
                >
                  <span>Enter My Universe</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-cyan-300">
          Initializing NOMAD...
        </div>
      }
    >
      <OnboardingInner />
    </Suspense>
  );
}
