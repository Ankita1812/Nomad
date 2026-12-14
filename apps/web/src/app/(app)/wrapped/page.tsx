'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  classifyTravelPersonality,
  computeTravelCoverage,
  computeTravelHighlights,
  computeTravelStatistics,
  filterDatasetByYear,
} from '@nomad/core';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Download,
  Pause,
  Play,
  Share2,
  Sparkles,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { GlassPanel } from '@/components/ui/GlassPanel';
import {
  SHARE_FORMAT_DIMENSIONS,
  renderWrappedCardToDataUrl,
  type ShareFormat,
} from '@/components/wrapped/ShareCardRenderer';

type WrappedScope = 'annual' | 'monthly' | 'lifetime' | 'milestones';

export default function WrappedPage() {
  const { dataset, availableYears, achievements } = useNomad();

  const [scope, setScope] = useState<WrappedScope>('annual');
  const [selectedYear, setSelectedYear] = useState<number>(() => availableYears[0] ?? 2026);
  const [selectedMonth, setSelectedMonth] = useState<number>(9); // 0-indexed (Oct)
  const [slideIdx, setSlideIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [shareFormat, setShareFormat] = useState<ShareFormat>('9:16');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [copiedFact, setCopiedFact] = useState(false);

  const scopedData = useMemo(() => {
    if (scope === 'lifetime' || scope === 'milestones') {
      return {
        destinations: dataset.destinations,
        trips: dataset.trips,
        journeys: dataset.journeys,
        label: scope === 'lifetime' ? 'Lifetime Universe' : 'Personal Milestones',
      };
    }

    if (scope === 'annual') {
      const s = filterDatasetByYear(
        dataset.destinations,
        dataset.trips,
        dataset.journeys,
        selectedYear
      );
      return { ...s, label: `${selectedYear} Annual Wrapped` };
    }

    // Monthly slice
    const monthJourneys = dataset.journeys.filter((j) => {
      const d = new Date(j.startedAt);
      return d.getUTCFullYear() === selectedYear && d.getUTCMonth() === selectedMonth;
    });
    const destIds = new Set<string>();
    for (const j of monthJourneys) {
      destIds.add(j.originDestId);
      destIds.add(j.destDestId);
    }
    const monthDests = dataset.destinations.filter((d) => destIds.has(d.id));
    const monthTrips = dataset.trips.filter((t) => {
      const d = new Date(t.startDate);
      return d.getUTCFullYear() === selectedYear && d.getUTCMonth() === selectedMonth;
    });
    const monthName = new Date(Date.UTC(selectedYear, selectedMonth, 1)).toLocaleDateString(
      'en-US',
      { month: 'long', timeZone: 'UTC' }
    );
    return {
      destinations: monthDests,
      trips: monthTrips,
      journeys: monthJourneys,
      label: `${monthName} ${selectedYear}`,
    };
  }, [scope, selectedYear, selectedMonth, dataset]);

  const stats = useMemo(
    () =>
      computeTravelStatistics(
        scopedData.destinations,
        scopedData.trips,
        scopedData.journeys
      ),
    [scopedData]
  );

  const coverage = useMemo(
    () => computeTravelCoverage(scopedData.destinations, scopedData.journeys),
    [scopedData]
  );

  const highlights = useMemo(
    () =>
      computeTravelHighlights(
        dataset.profile,
        scopedData.destinations,
        scopedData.trips,
        scopedData.journeys
      ),
    [dataset.profile, scopedData]
  );

  const personality = useMemo(
    () =>
      classifyTravelPersonality(
        stats,
        coverage,
        scopedData.destinations,
        scopedData.trips
      ),
    [stats, coverage, scopedData]
  );

  const topUnlockedAchievement =
    achievements.find((a) => Boolean(a.unlockedAt))?.title ?? 'First Liftoff';

  const slides = useMemo(() => {
    const milestoneSlides = achievements
      .filter((a) => Boolean(a.unlockedAt))
      .slice(0, 5)
      .map((a) => ({
        eyebrow: 'Personal Travel Milestone',
        headline: a.title,
        bigMetric: `${a.progressTarget} ${a.unit}`,
        subcopy: a.description,
        gradient: 'from-cyan-500/20 via-blue-600/20 to-violet-600/25',
      }));

    if (scope === 'milestones' && milestoneSlides.length > 0) {
      return milestoneSlides;
    }

    return [
      {
        eyebrow: scopedData.label,
        headline: `${dataset.profile.displayName}'s Travel Orbit`,
        bigMetric: `${stats.citiesVisited} Cities`,
        subcopy: `Across ${coverage.countriesVisited} countries and ${coverage.continentsExplored} continents.`,
        gradient: 'from-teal-400/25 via-cyan-500/20 to-[#030712]',
      },
      {
        eyebrow: 'Distance Covered',
        headline: `${Math.round(stats.totalDistanceKm).toLocaleString()} km`,
        bigMetric: `${stats.earthCircumferences.toFixed(2)}× Around Earth`,
        subcopy: `${Math.round(stats.totalAirDistanceKm).toLocaleString()} km in the sky · ${Math.round(stats.totalRoadDistanceKm).toLocaleString()} km on the road.`,
        gradient: 'from-rose-500/22 via-amber-500/18 to-[#030712]',
      },
      {
        eyebrow: 'Time Above the Clouds',
        headline: `${stats.flightHours.toFixed(1)} Flight Hours`,
        bigMetric: `${stats.numberOfFlights} Flights`,
        subcopy: highlights.longestFlight
          ? `Longest flight: ${highlights.longestFlight.label} (${highlights.longestFlight.distanceKm.toLocaleString()} km).`
          : 'Ready for your next takeoff.',
        gradient: 'from-violet-500/25 via-rose-500/18 to-[#030712]',
      },
      {
        eyebrow: 'Most Visited & Peak Month',
        headline: highlights.mostVisitedCity?.name ?? 'Exploring New Horizons',
        bigMetric: highlights.favouriteTravelMonth?.monthName ?? 'Year-Round',
        subcopy: `Biggest achievement unlocked: ${topUnlockedAchievement}.`,
        gradient: 'from-emerald-400/25 via-teal-500/20 to-[#030712]',
      },
      {
        eyebrow: 'Travel Personality',
        headline: personality.title,
        bigMetric: personality.dominantTrait,
        subcopy: personality.description,
        gradient: 'from-teal-300/25 via-cyan-400/20 to-rose-400/20',
      },
    ];
  }, [
    scope,
    scopedData.label,
    dataset.profile.displayName,
    stats,
    coverage,
    highlights,
    personality,
    topUnlockedAchievement,
    achievements,
  ]);

  useEffect(() => {
    setSlideIdx(0);
  }, [scope, selectedYear, selectedMonth]);

  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      setSlideIdx((i) => (i + 1) % slides.length);
    }, 4200);
    return () => clearInterval(timer);
  }, [autoPlay, slides.length]);

  const cardPayload = useMemo(
    () => ({
      scopeTitle: scopedData.label,
      explorerName: dataset.profile.displayName,
      personalityTitle: personality.title,
      personalityTagline: personality.tagline,
      citiesVisited: stats.citiesVisited,
      countriesVisited: coverage.countriesVisited,
      totalDistanceKm: stats.totalDistanceKm,
      flightHours: stats.flightHours,
      topDestination: highlights.mostVisitedCity?.name ?? 'World Explorer',
      favouriteMonth: highlights.favouriteTravelMonth?.monthName ?? 'All Year',
      topAchievement: topUnlockedAchievement,
      isDemo: dataset.profile.isDemoActive,
    }),
    [
      scopedData.label,
      dataset.profile.displayName,
      dataset.profile.isDemoActive,
      personality,
      stats,
      coverage.countriesVisited,
      highlights,
      topUnlockedAchievement,
    ]
  );

  useEffect(() => {
    try {
      const url = renderWrappedCardToDataUrl(shareFormat, cardPayload);
      setPreviewUrl(url);
    } catch {
      setPreviewUrl(null);
    }
  }, [shareFormat, cardPayload]);

  const currentSlide = slides[slideIdx] ?? slides[0];

  const handleDownloadGraphic = () => {
    const dataUrl = renderWrappedCardToDataUrl(shareFormat, cardPayload);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `nomad-wrapped-${shareFormat.replace(':', 'x')}.png`;
    link.click();
  };

  const handleShareFact = async () => {
    const shareText = `${currentSlide.eyebrow}: ${currentSlide.headline} — ${currentSlide.bigMetric}. ${currentSlide.subcopy} #NOMADTravelWrapped`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'NOMAD Travel Wrapped', text: shareText });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedFact(true);
      setTimeout(() => setCopiedFact(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header & Scope Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-telemetry text-xs uppercase tracking-[0.24em] text-cyan-400">
            Cinematic Recap Studio
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-white">
            My Travel Wrapped
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-2xl border border-white/10 bg-[#070d1f] p-1">
            {(
              [
                { id: 'annual', label: 'Annual' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'lifetime', label: 'Lifetime' },
                { id: 'milestones', label: 'Milestones' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium ${
                  scope === tab.id
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {(scope === 'annual' || scope === 'monthly') && (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              aria-label="Select recap year"
              className="font-mono-telemetry rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2 text-xs text-white"
            >
              {(availableYears.length ? availableYears : [2026]).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}

          {scope === 'monthly' && (
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              aria-label="Select recap month"
              className="rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2 text-xs text-white"
            >
              {Array.from({ length: 12 }, (_, m) => (
                <option key={m} value={m}>
                  {new Date(Date.UTC(2026, m, 1)).toLocaleDateString('en-US', {
                    month: 'long',
                    timeZone: 'UTC',
                  })}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Interactive Story Deck + Export Card Studio */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Animated Story Slide Player */}
        <GlassPanel glow className="relative flex min-h-[470px] flex-col justify-between overflow-hidden p-6 sm:p-8 lg:col-span-7">
          {/* Top Story Progress Bars */}
          <div className="z-10 flex items-center gap-1.5">
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Go to slide ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15"
              >
                <div
                  className={`h-full transition-all duration-300 ${
                    idx <= slideIdx ? 'bg-cyan-400' : 'bg-transparent'
                  }`}
                />
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${scope}-${slideIdx}-${selectedYear}-${selectedMonth}`}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -18 }}
              transition={{ duration: 0.35 }}
              className={`my-auto rounded-3xl bg-gradient-to-br ${currentSlide.gradient} border border-white/10 p-6 sm:p-8`}
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{currentSlide.eyebrow}</span>
              </div>
              <h2 className="font-display mt-5 text-3xl font-bold text-white sm:text-4xl">
                {currentSlide.headline}
              </h2>
              <p className="font-mono-telemetry mt-3 text-4xl font-bold text-cyan-300 sm:text-5xl">
                {currentSlide.bigMetric}
              </p>
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-200">
                {currentSlide.subcopy}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Story Controls */}
          <div className="z-10 flex flex-wrap items-center justify-between gap-3 pt-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
                aria-label="Previous story slide"
                className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-200 hover:border-cyan-400/40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setAutoPlay((v) => !v)}
                aria-label={autoPlay ? 'Pause story autoplay' : 'Play story autoplay'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-slate-200 hover:border-cyan-400/40"
              >
                {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{autoPlay ? 'Pause' : 'Auto-Play'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
                aria-label="Next story slide"
                className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-200 hover:border-cyan-400/40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleShareFact}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-400/15 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/25"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{copiedFact ? 'Copied Slide Fact!' : 'Share This Fact'}</span>
            </button>
          </div>
        </GlassPanel>

        {/* Multi-Format Share Card Exporter */}
        <GlassPanel className="flex flex-col justify-between gap-4 p-6 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-violet-300" />
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Shareable Graphic Studio
                </h2>
                <p className="text-xs text-slate-400">
                  Export crisp PNG cards for any social platform
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(SHARE_FORMAT_DIMENSIONS) as ShareFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setShareFormat(fmt)}
                  className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                    shareFormat === fmt
                      ? 'border-cyan-400 bg-cyan-400/15 text-cyan-100'
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'
                  }`}
                >
                  <span className="font-mono-telemetry block font-bold">{fmt}</span>
                  <span className="text-[10px] text-slate-400">
                    {SHARE_FORMAT_DIMENSIONS[fmt].label.split(' (')[0]}
                  </span>
                </button>
              ))}
            </div>

            {previewUrl && (
              <div className="flex max-h-72 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#030712] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={`NOMAD Wrapped ${shareFormat} preview`}
                  className="max-h-64 w-auto rounded-xl object-contain shadow-2xl"
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleDownloadGraphic}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-violet-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-[0_0_28px_rgba(0,240,255,0.28)] transition hover:brightness-110"
          >
            <Download className="h-4 w-4" />
            <span>Download {SHARE_FORMAT_DIMENSIONS[shareFormat].label}</span>
          </button>
        </GlassPanel>
      </div>
    </div>
  );
}
