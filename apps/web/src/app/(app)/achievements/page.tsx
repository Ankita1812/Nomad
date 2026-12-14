'use client';

import React, { useMemo, useState } from 'react';
import {
  Award,
  Camera,
  Car,
  CheckCircle2,
  Compass,
  Globe2,
  Landmark,
  Lock,
  MapPin,
  Moon,
  Mountain,
  Plane,
  Share2,
  Sparkles,
  Sunrise,
  Sunset,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { GlassPanel } from '@/components/ui/GlassPanel';

export default function AchievementsPage() {
  const { achievements, levelInfo } = useNomad();
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'in_progress'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const unlockedCount = achievements.filter((a) => Boolean(a.unlockedAt)).length;

  const filtered = useMemo(() => {
    if (filter === 'unlocked') return achievements.filter((a) => Boolean(a.unlockedAt));
    if (filter === 'in_progress') return achievements.filter((a) => !a.unlockedAt);
    return achievements;
  }, [achievements, filter]);

  const getIcon = (badgeCode: string) => {
    if (badgeCode.includes('sunrise') || badgeCode.includes('dawn')) return Sunrise;
    if (badgeCode.includes('sunset') || badgeCode.includes('golden')) return Sunset;
    if (badgeCode.includes('midnight')) return Moon;
    if (badgeCode.includes('sky')) return Plane;
    if (badgeCode.includes('road')) return Car;
    if (badgeCode.includes('peak')) return Mountain;
    if (badgeCode.includes('landmark')) return MapPin;
    if (badgeCode.includes('memory')) return Camera;
    if (badgeCode.includes('capital')) return Landmark;
    if (badgeCode.includes('globe') || badgeCode.includes('continents') || badgeCode.includes('island'))
      return Globe2;
    if (badgeCode.includes('border')) return Compass;
    return Award;
  };

  const handleShareBadge = async (badgeTitle: string, description: string, id: string) => {
    const text = `I unlocked "${badgeTitle}" on NOMAD — ${description}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard unsupported
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header & Explorer Level Hero */}
      <GlassPanel glow className="flex flex-col justify-between gap-6 p-6 md:flex-row md:items-center">
        <div className="space-y-2">
          <p className="font-mono-telemetry text-xs uppercase tracking-[0.24em] text-cyan-400">
            Explorer Progression & Milestones
          </p>
          <h1 className="font-display text-3xl font-bold text-white">
            Level {levelInfo.level} · {levelInfo.rankTitle}
          </h1>
          <p className="text-sm text-slate-300">
            {unlockedCount} of {achievements.length} badges unlocked ·{' '}
            <span className="font-mono-telemetry text-cyan-300">
              {levelInfo.xp.toLocaleString()} XP
            </span>
          </p>
        </div>

        <div className="w-full max-w-sm space-y-2">
          <div className="flex justify-between text-xs text-slate-300">
            <span>Next Rank Progress</span>
            <span className="font-mono-telemetry text-cyan-300">
              {levelInfo.xp} / {levelInfo.nextLevelXp} XP
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 transition-all duration-700"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Badges are evaluated strictly from your travel records with transparent verification status.
          </p>
        </div>
      </GlassPanel>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 rounded-2xl border border-white/10 bg-[#070d1f] p-1.5">
          {(
            [
              { id: 'all', label: `All (${achievements.length})` },
              { id: 'unlocked', label: `Unlocked (${unlockedCount})` },
              { id: 'in_progress', label: `In Progress (${achievements.length - unlockedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                filter === tab.id
                  ? 'bg-cyan-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Achievement Badges Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((ach) => {
          const unlocked = Boolean(ach.unlockedAt);
          const pct = Math.min(100, Math.round((ach.progressCurrent / ach.progressTarget) * 100));
          const Icon = getIcon(ach.badgeCode);

          return (
            <GlassPanel
              key={ach.id}
              glow={unlocked}
              className={`flex flex-col justify-between p-5 transition ${
                unlocked ? '' : 'opacity-80'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${
                      unlocked
                        ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-300 shadow-[0_0_24px_rgba(0,240,255,0.2)]'
                        : 'border-white/10 bg-white/5 text-slate-500'
                    }`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                        unlocked
                          ? 'bg-emerald-400/15 text-emerald-300'
                          : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Unlocked
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3" /> {pct}%
                        </>
                      )}
                    </span>
                    <span className="font-mono-telemetry text-[10px] text-cyan-300/80">
                      +{ach.xpReward} XP
                    </span>
                  </div>
                </div>

                <h2 className="font-display mt-4 text-lg font-bold text-white">
                  {ach.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {ach.description}
                </p>
              </div>

              <div className="mt-5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-telemetry text-slate-300">
                    {ach.progressCurrent.toLocaleString()} / {ach.progressTarget.toLocaleString()} {ach.unit}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {ach.qualifiedStatus === 'verified_only' ? 'Verified' : 'Includes Est.'}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      unlocked
                        ? 'bg-gradient-to-r from-cyan-400 to-emerald-400'
                        : 'bg-gradient-to-r from-blue-500 to-violet-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {unlocked && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Sparkles className="h-3 w-3 text-cyan-300" />
                      Achieved {ach.unlockedAt?.slice(0, 10)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleShareBadge(ach.title, ach.description, ach.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-400/20"
                    >
                      <Share2 className="h-3 w-3" />
                      <span>{copiedId === ach.id ? 'Copied!' : 'Share'}</span>
                    </button>
                  </div>
                )}
              </div>
            </GlassPanel>
          );
        })}
      </div>
    </div>
  );
}
