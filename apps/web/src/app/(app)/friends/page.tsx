'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { TRAVEL_PERSONALITIES, type TravelChallenge } from '@nomad/core';
import {
  Award,
  Check,
  Clock,
  ExternalLink,
  Flame,
  Lock,
  MapPin,
  Plus,
  Search,
  Share2,
  Shield,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { useTheme } from '@/context/ThemeContext';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { isFirebaseConfigured } from '@/lib/firebase';
import {
  fetchExplorerSummaryFromFirestore,
  searchExplorersInFirestore,
} from '@/lib/firebaseStore';
import {
  getExplorerPublicSummary,
  getSuggestedExplorers,
  searchRegisteredExplorers,
  type ExplorerPublicSummary,
  type SuggestedExplorer,
} from '@/lib/socialRegistry';

type CompareCategory =
  | 'citiesVisited'
  | 'countriesVisited'
  | 'flightHours'
  | 'totalDistanceKm'
  | 'roadTripsCount'
  | 'newDestinationsThisYear';

const CATEGORY_LABELS: Record<CompareCategory, { label: string; unit: string }> = {
  citiesVisited: { label: 'Cities Visited', unit: 'cities' },
  countriesVisited: { label: 'Countries Explored', unit: 'countries' },
  flightHours: { label: 'Flight Hours', unit: 'hrs' },
  totalDistanceKm: { label: 'Distance Travelled', unit: 'km' },
  roadTripsCount: { label: 'Road Trips', unit: 'trips' },
  newDestinationsThisYear: { label: 'New Destinations', unit: 'new' },
};

export default function FriendsPage() {
  const {
    session,
    dataset,
    lifetimeStatistics,
    friendships,
    incomingFriendRequests,
    outgoingFriendRequests,
    challenges,
    addFriendInvite,
    respondToFriendInvite,
    createChallenge,
  } = useNomad();

  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [category, setCategory] = useState<CompareCategory>('citiesVisited');
  const [inviteInput, setInviteInput] = useState('');
  const [handleSearchQuery, setHandleSearchQuery] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [selectedHandle, setSelectedHandle] = useState<string | null>(null);

  const [challengeTitle, setChallengeTitle] = useState('');
  const [challengeMetric, setChallengeMetric] =
    useState<TravelChallenge['metricType']>('cities');
  const [challengeTarget, setChallengeTarget] = useState('15');

  const [remoteProfile, setRemoteProfile] = useState<ExplorerPublicSummary | null>(null);
  const [remoteSearchResults, setRemoteSearchResults] = useState<SuggestedExplorer[]>([]);

  const localProfile = useMemo(
    () => (selectedHandle ? getExplorerPublicSummary(selectedHandle, dataset, session) : null),
    [selectedHandle, dataset, session]
  );

  useEffect(() => {
    if (!selectedHandle || !isFirebaseConfigured()) {
      setRemoteProfile(null);
      return;
    }
    let cancelled = false;
    void fetchExplorerSummaryFromFirestore(selectedHandle).then((res) => {
      if (!cancelled) setRemoteProfile(res);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedHandle]);

  const selectedProfile = remoteProfile ?? localProfile;

  const suggestedExplorers = useMemo(() => {
    const exclude = new Set<string>([
      ...friendships.map((f) => f.friendUsername.toLowerCase()),
      ...incomingFriendRequests.map((r) => r.requesterHandle.toLowerCase()),
      ...outgoingFriendRequests.map((r) => r.addresseeHandle.toLowerCase()),
    ]);
    return getSuggestedExplorers(dataset.socialProfile.username, exclude);
  }, [dataset.socialProfile.username, friendships, incomingFriendRequests, outgoingFriendRequests]);

  useEffect(() => {
    if (!handleSearchQuery.trim() || !isFirebaseConfigured()) {
      setRemoteSearchResults([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void searchExplorersInFirestore(handleSearchQuery, dataset.socialProfile.username).then(
        (res) => {
          if (!cancelled) setRemoteSearchResults(res);
        }
      );
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [handleSearchQuery, dataset.socialProfile.username]);

  const searchedExplorers = useMemo(() => {
    if (!handleSearchQuery.trim()) return [];
    const local = searchRegisteredExplorers(handleSearchQuery, dataset.socialProfile.username);
    const byHandle = new Map<string, SuggestedExplorer>();
    for (const item of remoteSearchResults) byHandle.set(item.handle.toLowerCase(), item);
    for (const item of local) {
      if (!byHandle.has(item.handle.toLowerCase())) {
        byHandle.set(item.handle.toLowerCase(), item);
      }
    }
    return Array.from(byHandle.values());
  }, [handleSearchQuery, dataset.socialProfile.username, remoteSearchResults]);

  const currentYear = new Date().getUTCFullYear();
  const userNewThisYear = useMemo(
    () =>
      dataset.destinations.filter(
        (d) => new Date(d.firstVisitedAt).getUTCFullYear() === currentYear
      ).length,
    [dataset.destinations, currentYear]
  );

  const leaderboard = useMemo(() => {
    const you = {
      id: dataset.profile.userId,
      name: `${dataset.profile.displayName} (You)`,
      username: dataset.socialProfile.username,
      personality: TRAVEL_PERSONALITIES[dataset.profile.travelPersonality]?.title ?? 'Explorer',
      isYou: true,
      stats: {
        citiesVisited: lifetimeStatistics.citiesVisited,
        countriesVisited: lifetimeStatistics.countriesVisited,
        flightHours: Math.round(lifetimeStatistics.flightHours * 10) / 10,
        totalDistanceKm: Math.round(lifetimeStatistics.totalDistanceKm),
        roadTripsCount: lifetimeStatistics.numberOfRoadTrips,
        newDestinationsThisYear: userNewThisYear,
      },
    };

    const peers = friendships
      .filter((f) => f.status === 'accepted' && f.statsSummary)
      .map((f) => ({
        id: f.id,
        name: f.friendDisplayName,
        username: f.friendUsername,
        personality: TRAVEL_PERSONALITIES[f.friendPersonality]?.title ?? 'Explorer',
        isYou: false,
        stats: f.statsSummary!,
      }));

    return [you, ...peers].sort((a, b) => b.stats[category] - a.stats[category]);
  }, [dataset, lifetimeStatistics, userNewThisYear, friendships, category]);

  const maxCategoryVal = Math.max(1, ...leaderboard.map((entry) => entry.stats[category]));

  const handleCopyInviteLink = async () => {
    const url = `${window.location.origin}/u/${encodeURIComponent(dataset.socialProfile.username)}`;
    try {
      await navigator.clipboard.writeText(url);
      setInviteCopied(true);
      setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-telemetry text-xs uppercase tracking-[0.24em] text-cyan-400">
            Social Orbit & Challenges
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-white">
            Friends & Comparisons
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-3 py-2 text-xs text-emerald-200">
            <Lock className="h-3.5 w-3.5" />
            <span>
              Profile: <strong className="uppercase">{dataset.socialProfile.visibility}</strong>
            </span>
          </span>
          <Link
            href={`/u/${encodeURIComponent(dataset.socialProfile.username)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-400/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/20"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Preview Profile Page</span>
          </Link>
        </div>
      </div>

      {/* Privacy Notice */}
      <GlassPanel className="flex items-center gap-3 border-cyan-400/20 px-4 py-3 text-xs text-slate-300">
        <Shield className="h-4 w-4 shrink-0 text-cyan-300" />
        <span>
          Privacy First: Friend comparisons only aggregate high-level totals. Your home coordinates ({dataset.profile.homeMaskRadiusKm} km mask) and exact historical routes remain strictly private by default.
        </span>
      </GlassPanel>

      {/* Comparison Matrix + Invite Friends */}
      <div className="grid gap-6 lg:grid-cols-12">
        <GlassPanel glow className="space-y-4 p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-cyan-300" />
              <h2 className="font-display text-lg font-bold text-white">
                Travel Leaderboard Comparison
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(CATEGORY_LABELS) as CompareCategory[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  className={`rounded-xl px-2.5 py-1 text-xs font-medium transition ${
                    category === key
                      ? 'bg-cyan-400 text-slate-950 font-semibold'
                      : 'border border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {CATEGORY_LABELS[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {leaderboard.map((row, idx) => {
              const val = row.stats[category];
              const pct = Math.max(4, Math.round((val / maxCategoryVal) * 100));
              return (
                <div
                  key={row.id}
                  onClick={() => {
                    if (!row.isYou) setSelectedHandle(row.username);
                  }}
                  role={!row.isYou ? 'button' : undefined}
                  tabIndex={!row.isYou ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (!row.isYou && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      setSelectedHandle(row.username);
                    }
                  }}
                  className={`rounded-2xl border p-4 transition ${
                    row.isYou
                      ? 'border-cyan-400/40 bg-cyan-400/10'
                      : selectedHandle === row.username
                      ? 'cursor-pointer border-teal-400/60 bg-teal-400/10'
                      : 'cursor-pointer border-white/10 bg-white/[0.025] hover:border-cyan-400/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-3">
                      <span className="font-mono-telemetry flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-xs font-bold text-cyan-300">
                        #{idx + 1}
                      </span>
                      <div>
                        <p className="font-semibold text-white">{row.name}</p>
                        <p className="text-[11px] text-slate-400">
                          @{row.username} · {row.personality}
                          {!row.isYou && ' · View Timeline & Badges →'}
                        </p>
                      </div>
                    </div>
                    <p className="font-mono-telemetry text-base font-bold text-white">
                      {val.toLocaleString()} {CATEGORY_LABELS[category].unit}
                    </p>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full ${
                        row.isYou
                          ? 'bg-gradient-to-r from-cyan-400 to-blue-500'
                          : 'bg-gradient-to-r from-slate-400 to-violet-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </GlassPanel>

        {/* Invite Friends & Pending */}
        <GlassPanel className="flex flex-col justify-between gap-5 p-6 lg:col-span-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-violet-300" />
              <h2 className="font-display text-lg font-bold text-white">
                Invite Explorers
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Send an invite to compare cities, countries, flight hours, and join challenges together.
            </p>

            {/* Search User Handles (Dropdown) */}
            <div className="relative">
              <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                Search Usernames
              </label>
              <div
                className={`flex items-center rounded-xl border px-2.5 transition ${
                  isLight
                    ? 'border-teal-500/30 bg-white focus-within:border-teal-500'
                    : 'border-white/15 bg-[#070d1f] focus-within:border-cyan-400'
                }`}
              >
                <Search className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                <input
                  type="text"
                  value={handleSearchQuery}
                  onFocus={() => setSearchDropdownOpen(true)}
                  onBlur={() => setTimeout(() => setSearchDropdownOpen(false), 180)}
                  onChange={(e) => {
                    setHandleSearchQuery(e.target.value);
                    setSearchDropdownOpen(true);
                  }}
                  placeholder="Search @username or traveler name..."
                  className={`w-full bg-transparent px-2 py-2 text-xs outline-none ${
                    isLight
                      ? 'text-slate-900 placeholder:text-slate-400'
                      : 'text-white placeholder:text-slate-500'
                  }`}
                />
                {handleSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setHandleSearchQuery('');
                      setSearchDropdownOpen(false);
                    }}
                    aria-label="Clear handle search"
                    className={isLight ? 'text-slate-500 hover:text-slate-800' : 'text-slate-400 hover:text-white'}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {searchDropdownOpen && handleSearchQuery.trim().length > 0 && (
                <div
                  className={`absolute left-0 right-0 top-full z-30 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border p-1.5 shadow-2xl ${
                    isLight
                      ? 'border-teal-500/30 bg-white text-slate-900'
                      : 'border-cyan-400/35 bg-[#081024] text-white'
                  }`}
                >
                  {searchedExplorers.length === 0 ? (
                    <p className={`px-3 py-2 text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      No registered username matches &ldquo;{handleSearchQuery.trim()}&rdquo;.
                    </p>
                  ) : (
                    searchedExplorers.map((u) => {
                      const alreadyFriend = friendships.some(
                        (f) => f.friendUsername.toLowerCase() === u.handle.toLowerCase()
                      );
                      const pendingOut = outgoingFriendRequests.some(
                        (r) => r.addresseeHandle.toLowerCase() === u.handle.toLowerCase()
                      );
                      return (
                        <div
                          key={u.handle}
                          className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition ${
                            isLight ? 'hover:bg-teal-50' : 'hover:bg-cyan-400/10'
                          }`}
                        >
                          <button
                            type="button"
                            onMouseDown={(ev) => {
                              ev.preventDefault();
                              setSelectedHandle(u.handle);
                              setSearchDropdownOpen(false);
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <p className={`truncate font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                              {u.displayName}
                            </p>
                            <p className={`font-mono-telemetry truncate text-[10px] ${isLight ? 'text-teal-700' : 'text-cyan-300'}`}>
                              @{u.handle} · {u.stats.citiesVisited} cities
                            </p>
                          </button>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onMouseDown={(ev) => {
                                ev.preventDefault();
                                setSelectedHandle(u.handle);
                                setSearchDropdownOpen(false);
                              }}
                              className={`rounded-lg border px-2 py-1 text-[10px] font-medium ${
                                isLight
                                  ? 'border-slate-300 text-slate-700 hover:border-teal-500'
                                  : 'border-white/15 text-slate-200 hover:border-cyan-400/40'
                              }`}
                            >
                              View
                            </button>
                            {alreadyFriend ? (
                              <span
                                className={`rounded-lg px-2 py-1 text-[10px] font-medium ${
                                  isLight
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-emerald-400/15 text-emerald-300'
                                }`}
                              >
                                {pendingOut ? 'Pending' : 'Connected'}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onMouseDown={(ev) => {
                                  ev.preventDefault();
                                  addFriendInvite(u.handle);
                                  setSearchDropdownOpen(false);
                                }}
                                className="rounded-lg bg-cyan-400 px-2.5 py-1 text-[10px] font-semibold text-slate-950 hover:brightness-110"
                              >
                                Invite
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!inviteInput.trim()) return;
                addFriendInvite(inviteInput);
                setInviteInput('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value)}
                placeholder="Friend's name or @username"
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                className="rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:brightness-110"
              >
                Invite
              </button>
            </form>

            <button
              type="button"
              onClick={handleCopyInviteLink}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-400/10 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/20"
            >
              {inviteCopied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
              <span>{inviteCopied ? 'Profile Link Copied!' : 'Copy Shareable Invite Link'}</span>
            </button>

            {incomingFriendRequests.length > 0 && (
              <div className="space-y-2 border-t border-white/10 pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                  Incoming Invites ({incomingFriendRequests.length})
                </p>
                {incomingFriendRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-xl border border-cyan-400/30 bg-cyan-400/10 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedHandle(req.requesterHandle)}
                        className="text-left hover:underline"
                      >
                        <p className="font-semibold text-white">{req.requesterName}</p>
                        <p className="text-[10px] text-cyan-200">@{req.requesterHandle}</p>
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => respondToFriendInvite(req.id, 'accepted')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:brightness-110"
                        >
                          <Check className="h-3 w-3" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => respondToFriendInvite(req.id, 'declined')}
                          aria-label={`Decline ${req.requesterHandle}`}
                          className="rounded-lg border border-rose-400/30 bg-rose-500/15 p-1 text-rose-200 hover:bg-rose-500/25"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 border-t border-white/10 pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Connections ({friendships.length})
              </p>
              {friendships.map((f) => {
                const isSelected = selectedHandle === f.friendUsername;
                return (
                  <div
                    key={f.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                      isSelected
                        ? 'border-cyan-400/50 bg-cyan-400/10'
                        : 'border-white/10 bg-white/[0.02] hover:border-cyan-400/35'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedHandle(f.friendUsername)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate font-medium text-white">{f.friendDisplayName}</p>
                      <p className="truncate text-[10px] text-slate-400">
                        @{f.friendUsername} · <span className="text-cyan-300">View profile →</span>
                      </p>
                    </button>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] uppercase ${
                          f.status === 'accepted'
                            ? 'bg-emerald-400/15 text-emerald-300'
                            : 'bg-amber-400/15 text-amber-300'
                        }`}
                      >
                        {f.status}
                      </span>
                      <Link
                        href={`/u/${encodeURIComponent(f.friendUsername)}`}
                        aria-label={`Open ${f.friendDisplayName} public card`}
                        className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-cyan-300"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </GlassPanel>
      </div>

      {/* Selected Friend Profile Drawer: Timeline & Unlocked Achievements */}
      {selectedProfile && (
        <GlassPanel glow className="space-y-5 border-cyan-400/35 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-start gap-3.5">
              {selectedProfile.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedProfile.avatarUrl}
                  alt={selectedProfile.displayName}
                  className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-cyan-400/50"
                />
              ) : (
                <span className="font-display flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-rose-500 text-xl font-bold text-white">
                  {selectedProfile.displayName.charAt(0).toUpperCase()}
                </span>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-cyan-400/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                    Explorer Profile
                  </span>
                  <span className="font-mono-telemetry rounded-full bg-teal-400/15 px-2.5 py-0.5 text-[11px] text-teal-300">
                    LVL {selectedProfile.levelInfo.level} · {selectedProfile.levelInfo.rankTitle}
                  </span>
                  <span className="rounded-full bg-violet-400/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-200">
                    {selectedProfile.personalityTitle}
                  </span>
                </div>
                <h2 className="font-display mt-2 text-2xl font-bold text-white">
                  {selectedProfile.displayName}{' '}
                  <span className="font-mono-telemetry text-base font-normal text-cyan-300">
                    @{selectedProfile.handle}
                  </span>
                </h2>
                {selectedProfile.bio && (
                  <p className="mt-1 text-xs text-slate-300">{selectedProfile.bio}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href={`/u/${encodeURIComponent(selectedProfile.handle)}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-400/20"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Public Card</span>
              </Link>
              <button
                type="button"
                onClick={() => setSelectedHandle(null)}
                aria-label="Close friend profile"
                className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Cities</p>
              <p className="font-display mt-1 text-xl font-bold text-white">
                {selectedProfile.stats.citiesVisited}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Countries</p>
              <p className="font-display mt-1 text-xl font-bold text-white">
                {selectedProfile.stats.countriesVisited}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Distance</p>
              <p className="font-display mt-1 text-xl font-bold text-white">
                {Math.round(selectedProfile.stats.totalDistanceKm).toLocaleString()} km
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Flight Hours</p>
              <p className="font-display mt-1 text-xl font-bold text-white">
                {selectedProfile.stats.flightHours.toFixed(1)}h
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Timeline */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-cyan-300" />
                <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                  Travel Timeline ({selectedProfile.timeline.length})
                </h3>
              </div>
              {selectedProfile.timeline.length === 0 ? (
                <p className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-xs text-slate-400">
                  No public journeys logged yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedProfile.timeline.map((item) => (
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
                          {item.destinations.map((destName, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 rounded-md bg-teal-400/10 px-2 py-0.5 text-[10px] text-teal-200"
                            >
                              <MapPin className="h-2.5 w-2.5" />
                              {destName}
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
                <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                  Unlocked Achievements ({selectedProfile.unlockedAchievements.length})
                </h3>
              </div>
              {selectedProfile.unlockedAchievements.length === 0 ? (
                <p className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-xs text-slate-400">
                  Just starting their journey — first badges coming soon!
                </p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {selectedProfile.unlockedAchievements.map((ach) => (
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
        </GlassPanel>
      )}

      {/* Suggested Explorers */}
      {suggestedExplorers.length > 0 && (
        <GlassPanel className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-cyan-300" />
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Suggested Explorers
                </h2>
                <p className="text-xs text-slate-400">
                  Other registered explorers ready to connect with on NOMAD.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {suggestedExplorers.map((sug) => {
              const pInfo = TRAVEL_PERSONALITIES[sug.personality];
              return (
                <div
                  key={sug.handle}
                  className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.025] p-4 text-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          sug.isRealAccount
                            ? 'bg-emerald-400/15 text-emerald-300'
                            : 'bg-violet-400/15 text-violet-200'
                        }`}
                      >
                        {sug.isRealAccount ? 'On This Device' : 'Community Explorer'}
                      </span>
                      <span className="font-mono-telemetry text-[10px] text-slate-400">
                        {sug.stats.citiesVisited} cities · {sug.stats.countriesVisited} countries
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-white">{sug.displayName}</p>
                    <p className="font-mono-telemetry text-[11px] text-cyan-300">
                      @{sug.handle}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {pInfo?.title ?? 'Explorer'} · {sug.bio}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setSelectedHandle(sug.handle)}
                      className="flex-1 rounded-xl border border-white/15 bg-white/5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-cyan-400/40"
                    >
                      View Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => addFriendInvite(sug.handle)}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-cyan-400 py-1.5 text-[11px] font-semibold text-slate-950 hover:brightness-110"
                    >
                      <UserPlus className="h-3 w-3" />
                      Invite
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </GlassPanel>
      )}

      {/* Travel Challenges */}
      <GlassPanel className="space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Travel Challenges
              </h2>
              <p className="text-xs text-slate-400">
                Friendly seasonal milestones with your travel circle
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!challengeTitle.trim()) return;
              createChallenge(
                challengeTitle.trim(),
                challengeMetric,
                Math.max(1, Number(challengeTarget) || 10)
              );
              setChallengeTitle('');
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              placeholder="New challenge title..."
              value={challengeTitle}
              onChange={(e) => setChallengeTitle(e.target.value)}
              className="rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2 text-xs text-white placeholder:text-slate-500"
            />
            <select
              value={challengeMetric}
              onChange={(e) =>
                setChallengeMetric(e.target.value as TravelChallenge['metricType'])
              }
              className="rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2 text-xs text-white"
            >
              <option value="cities">Cities</option>
              <option value="countries">Countries</option>
              <option value="distance_km">Distance (km)</option>
              <option value="flight_hours">Flight Hours</option>
              <option value="road_km">Road Distance (km)</option>
            </select>
            <input
              type="number"
              min={1}
              value={challengeTarget}
              onChange={(e) => setChallengeTarget(e.target.value)}
              className="w-24 rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-3.5 py-2 text-xs font-semibold text-slate-950"
            >
              <Plus className="h-3.5 w-3.5" />
              Create
            </button>
          </form>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {challenges.map((ch) => (
            <div
              key={ch.id}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display font-semibold text-white">{ch.title}</h3>
                  <p className="font-mono-telemetry mt-0.5 text-[11px] text-cyan-300">
                    Target: {ch.targetValue.toLocaleString()} {ch.metricType.replace('_', ' ')}
                  </p>
                </div>
                <span className="text-[10px] text-slate-400">
                  Ends {ch.endsAt.slice(0, 10)}
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {ch.participants.map((p) => {
                  const pct = Math.min(100, Math.round((p.currentValue / ch.targetValue) * 100));
                  return (
                    <div key={p.userId} className="space-y-1 text-xs">
                      <div className="flex justify-between text-slate-300">
                        <span>{p.displayName}</span>
                        <span className="font-mono-telemetry">
                          {p.currentValue.toLocaleString()} / {ch.targetValue.toLocaleString()} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-cyan-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </GlassPanel>
    </div>
  );
}
