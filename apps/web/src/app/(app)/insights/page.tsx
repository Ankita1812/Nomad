'use client';

import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  Car,
  Clock,
  Compass,
  Gauge,
  Globe2,
  MapPin,
  Moon,
  Navigation,
  Plane,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { useTheme } from '@/context/ThemeContext';
import { GlassPanel } from '@/components/ui/GlassPanel';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDistanceTick(value: number): string {
  if (value >= 1000) {
    const k = value / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return String(Math.round(value));
}

function getFactTheme(factId: string) {
  switch (factId) {
    case 'fact-earth-circ':
      return {
        gradient: 'from-sky-500/30 via-cyan-500/20 to-blue-600/30',
        iconBg: 'bg-cyan-400/20 text-cyan-300 border-cyan-400/40',
        accent: '#22d3ee',
        Icon: Globe2,
        scene: 'earth',
      } as const;
    case 'fact-sky-days':
      return {
        gradient: 'from-sky-400/30 via-indigo-500/20 to-amber-400/25',
        iconBg: 'bg-sky-400/20 text-sky-300 border-sky-400/40',
        accent: '#38bdf8',
        Icon: Plane,
        scene: 'sky',
      } as const;
    case 'fact-peak-year-cities':
      return {
        gradient: 'from-amber-500/30 via-orange-500/20 to-rose-500/30',
        iconBg: 'bg-amber-400/20 text-amber-300 border-amber-400/40',
        accent: '#fbbf24',
        Icon: MapPin,
        scene: 'cities',
      } as const;
    case 'fact-timezones':
      return {
        gradient: 'from-violet-500/30 via-fuchsia-500/20 to-indigo-600/30',
        iconBg: 'bg-violet-400/20 text-violet-300 border-violet-400/40',
        accent: '#c084fc',
        Icon: Clock,
        scene: 'zones',
      } as const;
    case 'fact-road-hours':
      return {
        gradient: 'from-emerald-500/30 via-teal-500/20 to-lime-500/25',
        iconBg: 'bg-emerald-400/20 text-emerald-300 border-emerald-400/40',
        accent: '#34d399',
        Icon: Car,
        scene: 'road',
      } as const;
    case 'fact-coverage-split':
      return {
        gradient: 'from-teal-500/30 via-cyan-500/20 to-emerald-500/25',
        iconBg: 'bg-teal-400/20 text-teal-300 border-teal-400/40',
        accent: '#2dd4bf',
        Icon: Compass,
        scene: 'atlas',
      } as const;
    case 'fact-farthest':
      return {
        gradient: 'from-rose-500/30 via-orange-500/20 to-amber-500/25',
        iconBg: 'bg-rose-400/20 text-rose-300 border-rose-400/40',
        accent: '#fb7185',
        Icon: Navigation,
        scene: 'horizon',
      } as const;
    default:
      return {
        gradient: 'from-indigo-500/30 via-purple-500/20 to-slate-700/30',
        iconBg: 'bg-indigo-400/20 text-indigo-300 border-indigo-400/40',
        accent: '#818cf8',
        Icon: Moon,
        scene: 'night',
      } as const;
  }
}

function FactIllustration({ scene, accent }: { scene: string; accent: string }) {
  if (scene === 'earth') {
    return (
      <svg viewBox="0 0 220 84" className="h-20 w-full opacity-90" aria-hidden="true">
        <circle cx="110" cy="44" r="24" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="1.5" />
        <path d="M94 34c7 2 11 9 8 15-4 6 4 11 11 8M116 24c4 5 11 7 13 14" stroke={accent} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <ellipse cx="110" cy="44" rx="54" ry="15" transform="rotate(-14 110 44)" fill="none" stroke={accent} strokeWidth="1.4" strokeDasharray="4 4" />
        <circle cx="158" cy="31" r="3.5" fill={accent} />
      </svg>
    );
  }
  if (scene === 'sky') {
    return (
      <svg viewBox="0 0 220 84" className="h-20 w-full opacity-90" aria-hidden="true">
        <path d="M18 64c14-10 34-10 46 0 12-9 28-8 38 0M118 66c12-8 29-8 40 0 10-7 26-6 36 0" stroke={accent} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.65" />
        <path d="M40 50 Q110 20 176 28" stroke={accent} strokeWidth="1.4" strokeDasharray="4 4" fill="none" />
        <path d="M158 22l18 4-14 8 2-6-6-6z" fill={accent} />
      </svg>
    );
  }
  if (scene === 'cities') {
    return (
      <svg viewBox="0 0 220 84" className="h-20 w-full opacity-90" aria-hidden="true">
        <path d="M16 70h188M34 70V46h16v24M56 70V34h20v36M82 70V50h16v20M108 70V28h22v42M138 70V40h18v30M162 70V52h18v18" stroke={accent} strokeWidth="1.6" fill={accent} fillOpacity="0.12" />
        <circle cx="66" cy="24" r="3.5" fill={accent} />
        <circle cx="119" cy="18" r="4" fill={accent} />
        <circle cx="147" cy="29" r="3" fill={accent} />
      </svg>
    );
  }
  if (scene === 'zones') {
    return (
      <svg viewBox="0 0 220 84" className="h-20 w-full opacity-90" aria-hidden="true">
        <circle cx="110" cy="42" r="24" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="1.5" />
        <ellipse cx="110" cy="42" rx="11" ry="24" fill="none" stroke={accent} strokeWidth="1.2" opacity="0.7" />
        <line x1="86" y1="42" x2="134" y2="42" stroke={accent} strokeWidth="1.2" opacity="0.7" />
        <path d="M110 42V29M110 42l9 6" stroke={accent} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (scene === 'road') {
    return (
      <svg viewBox="0 0 220 84" className="h-20 w-full opacity-90" aria-hidden="true">
        <path d="M16 66L58 30l34 26 36-32 42 42h34" fill={accent} fillOpacity="0.12" stroke={accent} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M72 74c24-12 22-22 38-28s18-10 12-18" fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="164" cy="22" r="6" fill={accent} fillOpacity="0.3" stroke={accent} strokeWidth="1.2" />
      </svg>
    );
  }
  if (scene === 'atlas') {
    return (
      <svg viewBox="0 0 220 84" className="h-20 w-full opacity-90" aria-hidden="true">
        <rect x="34" y="16" width="152" height="52" rx="10" fill={accent} fillOpacity="0.1" stroke={accent} strokeWidth="1.4" />
        <path d="M52 44c12-12 28-8 38 2s26 6 38-8 24-6 36 4" fill="none" stroke={accent} strokeWidth="1.6" />
        <circle cx="110" cy="42" r="9" fill="none" stroke={accent} strokeWidth="1.4" />
        <path d="M110 30v24M98 42h24" stroke={accent} strokeWidth="1.2" />
      </svg>
    );
  }
  if (scene === 'horizon') {
    return (
      <svg viewBox="0 0 220 84" className="h-20 w-full opacity-90" aria-hidden="true">
        <circle cx="164" cy="26" r="10" fill={accent} fillOpacity="0.28" />
        <path d="M18 68L68 38l38 22 40-30 56 38" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="1.5" />
        <path d="M36 58 Q106 14 164 26" fill="none" stroke={accent} strokeWidth="1.6" strokeDasharray="4 3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 220 84" className="h-20 w-full opacity-90" aria-hidden="true">
      <path d="M120 18a18 18 0 1 0 20 26 15 15 0 1 1-20-26z" fill={accent} fillOpacity="0.35" stroke={accent} strokeWidth="1.5" />
      <circle cx="52" cy="24" r="2" fill={accent} />
      <circle cx="76" cy="18" r="1.5" fill={accent} />
      <circle cx="164" cy="22" r="2" fill={accent} />
      <circle cx="178" cy="42" r="1.5" fill={accent} />
      <path d="M20 70L64 46l40 24 44-28 52 28" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="1.4" />
    </svg>
  );
}

export default function InsightsPage() {
  const { dataset, statistics, coverage, highlights, insights, selectedYear, setSelectedYear, availableYears } =
    useNomad();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [trajectoryView, setTrajectoryView] = useState<'auto' | 'year' | 'month'>('auto');

  const scopedJourneys = useMemo(() => {
    if (selectedYear === null) return dataset.journeys;
    return dataset.journeys.filter((j) => {
      const y = new Date(j.startedAt).getUTCFullYear();
      return y === selectedYear;
    });
  }, [dataset.journeys, selectedYear]);

  const distinctYearsCount = useMemo(() => {
    const years = new Set<number>();
    for (const j of scopedJourneys) {
      const y = new Date(j.startedAt).getUTCFullYear();
      if (!Number.isNaN(y)) years.add(y);
    }
    return years.size;
  }, [scopedJourneys]);

  const activeGranularity: 'year' | 'month' =
    trajectoryView === 'auto'
      ? selectedYear !== null || distinctYearsCount <= 1
        ? 'month'
        : 'year'
      : trajectoryView;

  const trajectoryChartData = useMemo(() => {
    const destNameById = new Map(dataset.destinations.map((d) => [d.id, d.name]));
    const scopedDests = dataset.destinations.filter((d) =>
      selectedYear === null ? true : new Date(d.lastVisitedAt).getUTCFullYear() === selectedYear
    );
    if (scopedJourneys.length === 0 && scopedDests.length === 0) return [];

    if (activeGranularity === 'month') {
      const buckets = MONTH_LABELS.map((label) => ({
        label,
        totalKm: 0,
        legs: 0,
        citySet: new Set<string>(),
      }));
      for (const j of scopedJourneys) {
        const d = new Date(j.startedAt);
        if (Number.isNaN(d.getTime())) continue;
        const m = d.getUTCMonth();
        const km = Math.max(0, Math.round(j.distanceKm));
        buckets[m].totalKm += km;
        buckets[m].legs += 1;
        const originName = destNameById.get(j.originDestId);
        const destName = destNameById.get(j.destDestId);
        if (originName) buckets[m].citySet.add(originName);
        if (destName) buckets[m].citySet.add(destName);
      }
      for (const dest of scopedDests) {
        const d = new Date(dest.lastVisitedAt);
        if (Number.isNaN(d.getTime())) continue;
        buckets[d.getUTCMonth()].citySet.add(dest.name);
      }
      return buckets.map(({ label, totalKm, legs, citySet }) => {
        const cities = Array.from(citySet);
        return {
          label,
          totalKm,
          legs,
          citiesCount: cities.length,
          cities,
        };
      });
    }

    const map = new Map<
      number,
      { label: string; totalKm: number; legs: number; citySet: Set<string> }
    >();
    const getOrCreate = (yr: number) => {
      let row = map.get(yr);
      if (!row) {
        row = { label: String(yr), totalKm: 0, legs: 0, citySet: new Set<string>() };
        map.set(yr, row);
      }
      return row;
    };
    for (const j of scopedJourneys) {
      const yr = new Date(j.startedAt).getUTCFullYear();
      if (Number.isNaN(yr)) continue;
      const row = getOrCreate(yr);
      const km = Math.max(0, Math.round(j.distanceKm));
      row.totalKm += km;
      row.legs += 1;
      const originName = destNameById.get(j.originDestId);
      const destName = destNameById.get(j.destDestId);
      if (originName) row.citySet.add(originName);
      if (destName) row.citySet.add(destName);
    }
    for (const dest of scopedDests) {
      const yr = new Date(dest.lastVisitedAt).getUTCFullYear();
      if (Number.isNaN(yr)) continue;
      getOrCreate(yr).citySet.add(dest.name);
    }
    return Array.from(map.values())
      .sort((a, b) => Number(a.label) - Number(b.label))
      .map(({ label, totalKm, legs, citySet }) => {
        const cities = Array.from(citySet);
        return {
          label,
          totalKm,
          legs,
          citiesCount: cities.length,
          cities,
        };
      });
  }, [dataset.destinations, scopedJourneys, selectedYear, activeGranularity]);

  const axisColor = isLight ? '#475569' : '#cbd5e1';
  const gridColor = isLight ? 'rgba(148,163,184,0.22)' : 'rgba(148,163,184,0.14)';
  const trajectoryStroke = isLight ? '#0284c7' : '#22d3ee';
  const radarColor = isLight ? '#ea580c' : '#2dd4bf';
  const tooltipStyle = {
    backgroundColor: isLight ? '#fffaf3' : '#081024',
    border: isLight ? '1px solid rgba(249,115,22,0.32)' : '1px solid rgba(34,211,238,0.35)',
    borderRadius: '12px',
    color: isLight ? '#0f172a' : '#f8fafc',
    fontSize: '12px',
  };
  const tooltipItemStyle = {
    color: isLight ? '#0f172a' : '#f8fafc',
    fontWeight: 600,
  };
  const tooltipLabelStyle = {
    color: isLight ? '#475569' : '#94a3b8',
    fontWeight: 600,
    marginBottom: '2px',
  };

  const categoryRadarData = useMemo(() => {
    const scopedSpots = (dataset.touristSpots ?? []).filter((s) =>
      selectedYear === null ? true : new Date(s.visitedAt).getUTCFullYear() === selectedYear
    );
    if (scopedSpots.length === 0) return [];

    const byCat = new Map<string, { axis: string; count: number; spotNames: string[] }>();
    for (const spot of scopedSpots) {
      const rawCat = spot.category.trim();
      if (!rawCat) continue;
      const key = rawCat.toLowerCase();
      const label = rawCat.charAt(0).toUpperCase() + rawCat.slice(1);
      const entry = byCat.get(key) ?? { axis: label, count: 0, spotNames: [] };
      entry.count += 1;
      entry.spotNames.push(spot.name);
      byCat.set(key, entry);
    }

    const list = Array.from(byCat.values()).sort((a, b) => b.count - a.count).slice(0, 8);
    const maxCount = Math.max(1, ...list.map((c) => c.count));
    return list.map((c) => ({
      axis: c.axis,
      count: c.count,
      score: Math.round((c.count / maxCount) * 100),
      detail: `${c.count} ${c.count === 1 ? 'place' : 'places'} (${c.spotNames.slice(0, 3).join(', ')}${c.spotNames.length > 3 ? '…' : ''})`,
    }));
  }, [dataset.touristSpots, selectedYear]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-telemetry text-xs uppercase tracking-[0.24em] text-cyan-400">
            Travel Insights Engine
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-white">
            Analytics & Unexpected Facts
          </h1>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-[#070d1f] p-1.5">
          <button
            type="button"
            onClick={() => setSelectedYear(null)}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium ${
              selectedYear === null
                ? 'bg-cyan-400 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            Lifetime
          </button>
          {availableYears.map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => setSelectedYear(y)}
              className={`font-mono-telemetry rounded-xl px-2.5 py-1.5 text-xs ${
                selectedYear === y
                  ? 'bg-cyan-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              {y}
            </button>
          ))}
        </div>
      </div>

      {/* Unexpected Travel Facts */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-cyan-300" />
          <h2 className="font-display text-lg font-semibold text-white">
            Unexpected Travel Facts
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {insights.map((ins) => {
            const themeMeta = getFactTheme(ins.id);
            const FactIcon = themeMeta.Icon;
            return (
              <GlassPanel
                key={ins.id}
                glow={ins.category === 'unexpected'}
                className="flex flex-col overflow-hidden p-0"
              >
                <div
                  className={`relative flex items-center justify-center bg-gradient-to-br px-4 pt-3 pb-2 ${themeMeta.gradient}`}
                >
                  <FactIllustration scene={themeMeta.scene} accent={themeMeta.accent} />
                  <div
                    className={`absolute left-3.5 top-3 flex h-8 w-8 items-center justify-center rounded-xl border ${themeMeta.iconBg}`}
                  >
                    <FactIcon className="h-4 w-4" />
                  </div>
                  {ins.isEstimated && (
                    <span className="absolute right-3 top-3 rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-medium text-violet-200">
                      Est.
                    </span>
                  )}
                </div>

                <div className="flex flex-1 items-center p-4">
                  <p className="text-sm font-medium leading-relaxed text-white">
                    {ins.factText}
                  </p>
                </div>
              </GlassPanel>
            );
          })}
        </div>
      </section>

      {/* Recharts Visualizations */}
      <div className="grid gap-6 lg:grid-cols-12">
        <GlassPanel className="min-w-0 p-6 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                {activeGranularity === 'month'
                  ? `Monthly Distance Trajectory${selectedYear ? ` (${selectedYear})` : ''}`
                  : 'Annual Distance Trajectory'}
              </h2>
              <p className="text-[11px] text-slate-400">
                Total distance (km) &amp; cities covered over time
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1 text-[11px]">
              <button
                type="button"
                onClick={() => setTrajectoryView('year')}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  activeGranularity === 'year'
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                By Year
              </button>
              <button
                type="button"
                onClick={() => setTrajectoryView('month')}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  activeGranularity === 'month'
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                By Month
              </button>
            </div>
          </div>

          {trajectoryChartData.length === 0 ? (
            <div className="flex h-[280px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.02] text-center">
              <Gauge className="h-8 w-8 text-cyan-400/50" />
              <p className="mt-2 text-sm font-medium text-white">
                No distance data logged yet
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Log a journey to chart your distance trajectory over time.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="h-[240px] w-full min-w-0">
                <ResponsiveContainer width="100%" height={240}>
                  <ComposedChart
                    data={trajectoryChartData}
                    margin={{ top: 12, right: 8, left: 4, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="nomadDistanceGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={trajectoryStroke} stopOpacity={0.42} />
                        <stop offset="95%" stopColor={trajectoryStroke} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={gridColor} vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke={axisColor}
                      tick={{ fill: axisColor, fontSize: 12 }}
                      tickLine={false}
                      axisLine={{ stroke: gridColor }}
                    />
                    <YAxis
                      yAxisId="km"
                      stroke={axisColor}
                      width={52}
                      tick={{ fill: axisColor, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={formatDistanceTick}
                    />
                    <YAxis
                      yAxisId="cities"
                      orientation="right"
                      allowDecimals={false}
                      stroke={radarColor}
                      width={34}
                      tick={{ fill: radarColor, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0]?.payload as {
                          label: string;
                          totalKm: number;
                          citiesCount: number;
                          cities: string[];
                        };
                        return (
                          <div
                            style={tooltipStyle}
                            className="max-w-[240px] px-3 py-2 shadow-xl"
                          >
                            <p style={tooltipLabelStyle}>{row.label}</p>
                            <p style={tooltipItemStyle}>
                              Distance: {row.totalKm.toLocaleString()} km
                            </p>
                            <p style={{ color: radarColor, fontWeight: 600 }}>
                              Cities Covered: {row.citiesCount}
                            </p>
                            {row.cities.length > 0 && (
                              <p
                                className="mt-1 text-[11px]"
                                style={{ color: axisColor }}
                              >
                                {row.cities.join(', ')}
                              </p>
                            )}
                          </div>
                        );
                      }}
                    />
                    <Area
                      yAxisId="km"
                      type="monotone"
                      dataKey="totalKm"
                      name="Distance (km)"
                      stroke={trajectoryStroke}
                      strokeWidth={2.5}
                      fill="url(#nomadDistanceGrad)"
                      dot={{ r: 3.5, fill: trajectoryStroke, strokeWidth: 0 }}
                      activeDot={{ r: 5.5, fill: trajectoryStroke }}
                    />
                    <Line
                      yAxisId="cities"
                      type="monotone"
                      dataKey="citiesCount"
                      name="Cities Covered"
                      stroke={radarColor}
                      strokeWidth={2.2}
                      dot={{ r: 3.5, fill: radarColor, strokeWidth: 0 }}
                      activeDot={{ r: 5.5, fill: radarColor }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px]">
                <div className="flex items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: trajectoryStroke }}
                    />
                    Distance (km)
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: radarColor }}
                    />
                    Cities Covered
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {trajectoryChartData
                    .filter((row) => row.citiesCount > 0)
                    .map((row) => (
                      <span
                        key={row.label}
                        className="rounded-md border border-teal-400/25 bg-teal-400/10 px-2 py-0.5 text-[10px] text-teal-200"
                        title={row.cities.join(', ')}
                      >
                        {row.label}: {row.citiesCount}{' '}
                        {row.citiesCount === 1 ? 'city' : 'cities'} ({row.cities.join(', ')})
                      </span>
                    ))}
                </div>
              </div>
            </div>
          )}
        </GlassPanel>

        <GlassPanel className="min-w-0 p-6 lg:col-span-4">
          <h2 className="font-display mb-1 text-base font-semibold text-white">
            Explorer DNA Radar
          </h2>
          <p className="mb-4 text-[11px] text-slate-400">
            Distribution across your logged place categories
          </p>
          {categoryRadarData.length === 0 ? (
            <div className="flex h-[280px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.02] px-4 text-center">
              <Compass className="h-8 w-8 text-teal-400/50" />
              <p className="mt-2 text-xs text-slate-400">
                Log tourist spots with your own categories to map your Explorer DNA radar.
              </p>
            </div>
          ) : categoryRadarData.length < 3 ? (
            <div className="space-y-3">
              <div className="h-[220px] w-full min-w-0">
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart
                    data={categoryRadarData}
                    layout="vertical"
                    margin={{ top: 8, right: 20, left: 8, bottom: 8 }}
                  >
                    <CartesianGrid stroke={gridColor} horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      stroke={axisColor}
                      tick={{ fill: axisColor, fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: gridColor }}
                    />
                    <YAxis
                      type="category"
                      dataKey="axis"
                      width={84}
                      stroke={axisColor}
                      tick={{ fill: axisColor, fontSize: 12, fontWeight: 600 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: isLight ? 'rgba(234,88,12,0.06)' : 'rgba(45,212,191,0.06)' }}
                      contentStyle={tooltipStyle}
                      itemStyle={tooltipItemStyle}
                      labelStyle={tooltipLabelStyle}
                      formatter={(_val: number, _name: string, item: { payload?: { detail?: string } }) => [
                        item?.payload?.detail ?? '',
                        'Logged',
                      ]}
                    />
                    <Bar
                      dataKey="count"
                      name="Places"
                      fill={radarColor}
                      maxBarSize={26}
                      radius={[0, 6, 6, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="border-t border-white/10 pt-2 text-[11px] text-slate-400">
                Log spots across at least 3 categories to form the full multi-axis radar polygon.
              </p>
            </div>
          ) : (
            <div className="h-[280px] w-full min-w-0">
              <ResponsiveContainer width="100%" height={280}>
                <RadarChart data={categoryRadarData} cx="50%" cy="50%" outerRadius="72%">
                  <PolarGrid stroke={gridColor} />
                  <PolarAngleAxis
                    dataKey="axis"
                    tick={{ fill: axisColor, fontSize: 11, fontWeight: 600 }}
                  />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    itemStyle={tooltipItemStyle}
                    labelStyle={tooltipLabelStyle}
                    formatter={(_val: number, _name: string, item: { payload?: { detail?: string } }) => [
                      item?.payload?.detail ?? '',
                      'Category',
                    ]}
                  />
                  <Radar
                    name="Explorer DNA"
                    dataKey="score"
                    stroke={radarColor}
                    strokeWidth={2.5}
                    fill={radarColor}
                    fillOpacity={isLight ? 0.26 : 0.34}
                    dot={{ r: 3.5, fill: radarColor, strokeWidth: 0 }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </GlassPanel>
      </div>

      {/* 4 Structured Insight Categories */}
      <div className="grid gap-6 md:grid-cols-2">
        <GlassPanel className="p-6">
          <div className="mb-4 flex items-center gap-2 text-cyan-300">
            <Gauge className="h-5 w-5" />
            <h2 className="font-display text-lg font-semibold text-white">
              Distance & Movement
            </h2>
          </div>
          <dl className="space-y-2.5 text-xs">
            {[
              ['Lifetime Kilometres Travelled', `${Math.round(statistics.totalDistanceKm).toLocaleString()} km`],
              ['Equivalent Earth Circumferences', `${statistics.earthCircumferences.toFixed(2)}×`],
              ['Total Flight Hours', `${statistics.flightHours.toFixed(1)} hrs`],
              ['Total Driving Hours', `${statistics.roadHours.toFixed(1)} hrs`],
              ['Longest Journey', highlights.longestJourney ? `${highlights.longestJourney.label} (${highlights.longestJourney.distanceKm.toLocaleString()} km)` : '—'],
              ['Average Journey Distance', `${Math.round(statistics.averageJourneyDistanceKm).toLocaleString()} km`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2 border-b border-white/5 pb-2">
                <dt className="text-slate-400">{k}</dt>
                <dd className="font-mono-telemetry font-medium text-white">{v}</dd>
              </div>
            ))}
          </dl>
        </GlassPanel>

        <GlassPanel className="p-6">
          <div className="mb-4 flex items-center gap-2 text-blue-300">
            <Compass className="h-5 w-5" />
            <h2 className="font-display text-lg font-semibold text-white">
              Geography & Exploration
            </h2>
          </div>
          <dl className="space-y-2.5 text-xs">
            {[
              ['Countries Visited', `${coverage.countriesVisited} / ${coverage.totalCountries} (${coverage.countryCoveragePercent}%)`],
              ['World Land Area Visited', `${coverage.landAreaCoveragePercent}%`],
              ['Cities Explored', String(statistics.citiesVisited)],
              ['Continents Explored', `${coverage.continentsExplored} / 7`],
              ['States & Provinces Covered', String(statistics.statesProvincesVisited)],
              ['Time Zones Crossed', String(statistics.timeZonesCrossed)],
              ['Capital Cities / Islands Visited', `${statistics.capitalCitiesVisited} capitals · ${statistics.islandsVisited} islands`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2 border-b border-white/5 pb-2">
                <dt className="text-slate-400">{k}</dt>
                <dd className="font-mono-telemetry font-medium text-white">{v}</dd>
              </div>
            ))}
          </dl>
        </GlassPanel>

        <GlassPanel className="p-6">
          <div className="mb-4 flex items-center gap-2 text-violet-300">
            <Calendar className="h-5 w-5" />
            <h2 className="font-display text-lg font-semibold text-white">
              Time & Lifestyle
            </h2>
          </div>
          <dl className="space-y-2.5 text-xs">
            {[
              ['Total Days Spent Travelling', `${statistics.totalDaysTravelling} days`],
              ['Total Nights Away From Home', `${statistics.totalNightsAway} nights`],
              ['Average Trip Duration', `${statistics.averageTripDurationDays} days`],
              ['Weekends Spent Travelling', `${statistics.weekendsTravelling} weekends`],
              ['Most Adventurous Month', highlights.favouriteTravelMonth ? `${highlights.favouriteTravelMonth.monthName}` : '—'],
              ['Most Active Travel Year', highlights.mostAdventurousYear ? String(highlights.mostAdventurousYear.year) : '—'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2 border-b border-white/5 pb-2">
                <dt className="text-slate-400">{k}</dt>
                <dd className="font-mono-telemetry font-medium text-white">{v}</dd>
              </div>
            ))}
          </dl>
        </GlassPanel>

        <GlassPanel className="p-6">
          <div className="mb-4 flex items-center gap-2 text-amber-300">
            <Trophy className="h-5 w-5" />
            <h2 className="font-display text-lg font-semibold text-white">
              Personal Records
            </h2>
          </div>
          <dl className="space-y-2.5 text-xs">
            {[
              ['First Recorded Flight', highlights.firstFlight ? `${highlights.firstFlight.label} (${highlights.firstFlight.date})` : '—'],
              ['First International Trip', highlights.firstInternationalTrip ? `${highlights.firstInternationalTrip.title} (${highlights.firstInternationalTrip.date})` : '—'],
              ['Longest Journey', highlights.longestJourney ? `${highlights.longestJourney.label}` : '—'],
              ['Most Visited Destination', highlights.mostVisitedCity ? `${highlights.mostVisitedCity.name} (${highlights.mostVisitedCity.visitCount}×)` : '—'],
              ['Farthest From Home', highlights.farthestFromHome ? `${highlights.farthestFromHome.name} (${highlights.farthestFromHome.distanceKm.toLocaleString()} km)` : '—'],
              ['Peak New Cities Year', highlights.highestNewDestinationsYear ? `${highlights.highestNewDestinationsYear.year} (${highlights.highestNewDestinationsYear.newCities} cities)` : '—'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2 border-b border-white/5 pb-2">
                <dt className="text-slate-400">{k}</dt>
                <dd className="font-mono-telemetry font-medium text-white">{v}</dd>
              </div>
            ))}
          </dl>
        </GlassPanel>
      </div>
    </div>
  );
}
