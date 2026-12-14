'use client';

import React, { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Award,
  Check,
  Clock,
  Globe2,
  Lock,
  MapPin,
  Sparkles,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { isFirebaseConfigured } from '@/lib/firebase';
import { fetchExplorerSummaryFromFirestore } from '@/lib/firebaseStore';
import { getExplorerPublicSummary, type ExplorerPublicSummary } from '@/lib/socialRegistry';
import { normalizePublicHandle } from '@/lib/auth';

export default function PublicProfileClient({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = use(params);
  const [resolvedHandle, setResolvedHandle] = useState(() =>
    normalizePublicHandle(decodeURIComponent(username))
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const seg = window.location.pathname.replace(/^\/u\//, '').split('/')[0];
      if (seg) {
        setResolvedHandle(normalizePublicHandle(decodeURIComponent(seg)));
      }
    }
  }, [username]);

  const cleanHandle = resolvedHandle;

  const {
    ready,
    session,
    dataset,
    friendships,
    incomingFriendRequests,
    outgoingFriendRequests,
    addFriendInvite,
    respondToFriendInvite,
  } = useNomad();

  const [remoteSummary, setRemoteSummary] = useState<ExplorerPublicSummary | null>(null);

  useEffect(() => {
    if (!cleanHandle || !isFirebaseConfigured()) return;
    let cancelled = false;
    void fetchExplorerSummaryFromFirestore(cleanHandle).then((res) => {
      if (!cancelled && res) setRemoteSummary(res);
    });
    return () => {
      cancelled = true;
    };
  }, [cleanHandle]);

  const localSummary = useMemo(() => {
    if (!ready) return null;
    return getExplorerPublicSummary(cleanHandle, dataset, session);
  }, [ready, cleanHandle, dataset, session]);

  const summary = localSummary ?? remoteSummary;

  const myHandle = normalizePublicHandle(session?.publicHandle ?? dataset.socialProfile.username);
  const isSelf = cleanHandle === myHandle;

  const isAcceptedFriend = friendships.some(
    (f) => f.friendUsername.toLowerCase() === cleanHandle && f.status === 'accepted'
  );
  const isOutgoingPending =
    outgoingFriendRequests.some((r) => r.addresseeHandle.toLowerCase() === cleanHandle) ||
    friendships.some(
      (f) => f.friendUsername.toLowerCase() === cleanHandle && f.status === 'pending'
    );
  const incomingReq = incomingFriendRequests.find(
    (r) => r.requesterHandle.toLowerCase() === cleanHandle
  );

  const canViewFullDetails =
    Boolean(summary) &&
    (isSelf ||
      isAcceptedFriend ||
      Boolean(incomingReq) ||
      summary?.visibility === 'public' ||
      summary?.visibility === 'friends');

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col justify-center px-4 py-10">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link
          href="/friends"
          className="inline-flex items-center gap-2 text-xs font-medium text-cyan-300 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Friends &amp; Comparisons</span>
        </Link>
        {summary && (
          <span className="font-mono-telemetry rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-slate-300">
            @{summary.handle}
          </span>
        )}
      </div>

      {!summary || !canViewFullDetails ? (
        <GlassPanel glow className="p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-display mt-4 text-2xl font-bold text-white">
            {summary
              ? `${summary.displayName} (@${summary.handle})'s Travel Universe is Private`
              : `@${cleanHandle}'s Travel Universe`}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
            {summary
              ? 'This explorer keeps their travel timeline private until you connect as friends.'
              : 'No local public explorer profile matches this handle yet. Send a friend invite so they receive it when they log in.'}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {isSelf ? (
              <Link
                href="/settings"
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-semibold text-slate-950"
              >
                Open Privacy Controls
              </Link>
            ) : incomingReq ? (
              <button
                type="button"
                onClick={() => respondToFriendInvite(incomingReq.id, 'accepted')}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:brightness-110"
              >
                <Check className="h-4 w-4" />
                <span>Accept Friend Invite</span>
              </button>
            ) : isOutgoingPending ? (
              <span className="inline-flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs font-semibold text-amber-200">
                Invite Pending Acceptance
              </span>
            ) : (
              <button
                type="button"
                onClick={() => addFriendInvite(cleanHandle)}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:brightness-110"
              >
                <UserPlus className="h-4 w-4" />
                <span>Send Friend Invite to @{cleanHandle}</span>
              </button>
            )}
          </div>
        </GlassPanel>
      ) : (
        <GlassPanel glow className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
            <div className="flex items-start gap-4">
              {summary.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={summary.avatarUrl}
                  alt={summary.displayName}
                  className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-cyan-400/50"
                />
              ) : (
                <span className="font-display flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-rose-500 text-2xl font-bold text-white">
                  {summary.displayName.charAt(0).toUpperCase()}
                </span>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-mono-telemetry text-xs uppercase tracking-[0.22em] text-cyan-400">
                    Travel Identity · @{summary.handle}
                  </p>
                  <span className="font-mono-telemetry rounded-full bg-teal-400/15 px-2.5 py-0.5 text-[10px] text-teal-300">
                    LVL {summary.levelInfo.level} · {summary.levelInfo.rankTitle}
                  </span>
                </div>
                <h1 className="font-display mt-1 text-3xl font-bold text-white">
                  {summary.displayName}
                </h1>
                {summary.bio && <p className="mt-1 text-sm text-slate-300">{summary.bio}</p>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 rounded-2xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-2">
                <Sparkles className="h-4 w-4 text-cyan-300" />
                <span className="font-display text-sm font-bold text-white">
                  {summary.personalityTitle}
                </span>
              </div>

              {!isSelf && (
                <>
                  {isAcceptedFriend ? (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-400/15 px-3.5 py-2 text-xs font-semibold text-emerald-200">
                      <Check className="h-3.5 w-3.5" />
                      <span>Connected</span>
                    </span>
                  ) : incomingReq ? (
                    <button
                      type="button"
                      onClick={() => respondToFriendInvite(incomingReq.id, 'accepted')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:brightness-110"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Accept Invite</span>
                    </button>
                  ) : isOutgoingPending ? (
                    <span className="rounded-xl border border-amber-400/35 bg-amber-400/15 px-3.5 py-2 text-xs font-semibold text-amber-200">
                      Invite Pending
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => addFriendInvite(summary.handle)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:brightness-110"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Invite Friend</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs text-slate-400">Countries Explored</p>
              <p className="font-mono-telemetry mt-1 text-2xl font-bold text-white">
                {summary.stats.countriesVisited}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs text-slate-400">Cities Visited</p>
              <p className="font-mono-telemetry mt-1 text-2xl font-bold text-white">
                {summary.stats.citiesVisited}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs text-slate-400">Total Distance</p>
              <p className="font-mono-telemetry mt-1 text-2xl font-bold text-white">
                {Math.round(summary.stats.totalDistanceKm).toLocaleString()} km
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-xs text-slate-400">Flight Hours</p>
              <p className="font-mono-telemetry mt-1 text-2xl font-bold text-white">
                {summary.stats.flightHours.toFixed(1)} hrs
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Timeline */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-cyan-300" />
                <h2 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                  Travel Timeline ({summary.timeline.length})
                </h2>
              </div>
              {summary.timeline.length === 0 ? (
                <p className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-xs text-slate-400">
                  No journeys logged yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {summary.timeline.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-white/10 bg-white/[0.025] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-white">{item.title}</p>
                        <span className="font-mono-telemetry text-[10px] text-cyan-300">
                          {item.startDate}
                          {item.endDate && item.endDate !== item.startDate ? ` → ${item.endDate}` : ''}
                        </span>
                      </div>
                      {item.destinations.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {item.destinations.map((d, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 rounded-md bg-teal-400/10 px-2 py-0.5 text-[10px] text-teal-200"
                            >
                              <MapPin className="h-2.5 w-2.5" />
                              {d}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Achievements */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-300" />
                <h2 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                  Unlocked Achievements ({summary.unlockedAchievements.length})
                </h2>
              </div>
              {summary.unlockedAchievements.length === 0 ? (
                <p className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-xs text-slate-400">
                  First achievements unlock soon.
                </p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {summary.unlockedAchievements.map((ach) => (
                    <div
                      key={ach.id}
                      className="rounded-xl border border-amber-400/25 bg-amber-400/[0.07] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-200">
                          <Award className="h-3.5 w-3.5 text-amber-300" />
                          {ach.title}
                        </span>
                        <span className="font-mono-telemetry text-[10px] text-amber-300">
                          +{ach.xpReward} XP
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-300">{ach.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-white/10 pt-4 text-xs text-slate-400">
            <Globe2 className="h-4 w-4 text-cyan-400" />
            <span>
              Home location and precise historical coordinates are automatically masked on public profiles.
            </span>
          </div>
        </GlassPanel>
      )}
    </div>
  );
}
