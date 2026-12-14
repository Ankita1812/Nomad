import {
  COUNTRY_BY_ISO2,
  TRAVEL_PERSONALITIES,
  classifyTravelPersonality,
  computeTravelCoverage,
  computeTravelStatistics,
  evaluateAchievements,
  type ExplorerLevelInfo,
  type Friendship,
  type TravelAchievement,
  type TravelDataset,
  type TravelPersonalityId,
} from '@nomad/core';
import { getStoredAccounts, normalizePublicHandle, type AuthSession } from '@/lib/auth';

const SOCIAL_GRAPH_KEY = 'nomad_social_graph_v1';
export const SOCIAL_GRAPH_STORAGE_KEY = SOCIAL_GRAPH_KEY;
const ACCOUNT_DATA_PREFIX = 'nomad_acct_data_';

export interface StoredSocialConnection {
  id: string;
  requesterUserId: string;
  requesterHandle: string;
  requesterName: string;
  addresseeUserId?: string;
  addresseeHandle: string;
  addresseeName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface ExplorerPublicSummary {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl?: string;
  bio: string;
  personality: TravelPersonalityId;
  personalityTitle: string;
  visibility: 'private' | 'friends' | 'public';
  isRealAccount: boolean;
  stats: NonNullable<Friendship['statsSummary']>;
  coverage: {
    countriesVisited: number;
    countryCoveragePercent: number;
    landAreaCoveragePercent: number;
    continentsExplored: number;
  };
  timeline: Array<{
    id: string;
    title: string;
    startDate: string;
    endDate: string;
    isInternational: boolean;
    destinations: string[];
  }>;
  unlockedAchievements: TravelAchievement[];
  levelInfo: ExplorerLevelInfo;
}

export interface SuggestedExplorer {
  handle: string;
  displayName: string;
  bio: string;
  personality: TravelPersonalityId;
  isRealAccount: boolean;
  stats: NonNullable<Friendship['statsSummary']>;
}

export function getSocialGraph(): StoredSocialConnection[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SOCIAL_GRAPH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as StoredSocialConnection[]).filter(
      (c) => c.requesterUserId !== 'demo-user-nomad'
    );
  } catch {
    return [];
  }
}

function saveSocialGraph(list: StoredSocialConnection[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOCIAL_GRAPH_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota errors
  }
}

export function loadAccountDatasetFromStorage(userId: string): TravelDataset | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${ACCOUNT_DATA_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { dataset?: TravelDataset };
    return parsed?.dataset ?? null;
  } catch {
    return null;
  }
}

export function sendCrossAccountInvite(params: {
  requesterUserId: string;
  requesterHandle: string;
  requesterName: string;
  targetHandleOrName: string;
}): StoredSocialConnection {
  const clean = params.targetHandleOrName.trim();
  const normalizedTarget = normalizePublicHandle(clean);
  const accounts = getStoredAccounts();

  const matchedAccount = accounts.find(
    (a) =>
      a.publicHandle.toLowerCase() === normalizedTarget ||
      a.travelerName.toLowerCase() === clean.toLowerCase() ||
      a.email.toLowerCase() === clean.toLowerCase()
  );

  const addresseeHandle = matchedAccount?.publicHandle || normalizedTarget;
  const addresseeName = matchedAccount?.travelerName || clean;
  const addresseeUserId = matchedAccount?.userId;

  const current = getSocialGraph();
  const existing = current.find(
    (conn) =>
      ((conn.requesterHandle.toLowerCase() === params.requesterHandle.toLowerCase() &&
        conn.addresseeHandle.toLowerCase() === addresseeHandle.toLowerCase()) ||
        (conn.addresseeHandle.toLowerCase() === params.requesterHandle.toLowerCase() &&
          conn.requesterHandle.toLowerCase() === addresseeHandle.toLowerCase())) &&
      conn.status !== 'declined'
  );
  if (existing) return existing;

  const created: StoredSocialConnection = {
    id: `conn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    requesterUserId: params.requesterUserId,
    requesterHandle: normalizePublicHandle(params.requesterHandle),
    requesterName: params.requesterName,
    addresseeUserId,
    addresseeHandle,
    addresseeName,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  saveSocialGraph([created, ...current]);
  return created;
}

export function respondCrossAccountInvite(
  connectionId: string,
  decision: 'accepted' | 'declined'
): void {
  const current = getSocialGraph();
  const next = current.map((conn) =>
    conn.id === connectionId ? { ...conn, status: decision } : conn
  );
  saveSocialGraph(next);
}

export function getConnectionsForSession(sessionOrUser: {
  userId: string;
  publicHandle: string;
}): {
  incoming: StoredSocialConnection[];
  outgoing: StoredSocialConnection[];
  accepted: StoredSocialConnection[];
} {
  const myHandle = normalizePublicHandle(sessionOrUser.publicHandle);
  const myId = sessionOrUser.userId;
  const graph = getSocialGraph();

  const incoming: StoredSocialConnection[] = [];
  const outgoing: StoredSocialConnection[] = [];
  const accepted: StoredSocialConnection[] = [];

  for (const conn of graph) {
    const isRequester =
      conn.requesterUserId === myId || conn.requesterHandle.toLowerCase() === myHandle;
    const isAddressee =
      conn.addresseeUserId === myId || conn.addresseeHandle.toLowerCase() === myHandle;

    if (!isRequester && !isAddressee) continue;

    if (conn.status === 'accepted') {
      accepted.push(conn);
    } else if (conn.status === 'pending') {
      if (isAddressee && !isRequester) {
        incoming.push(conn);
      } else if (isRequester) {
        outgoing.push(conn);
      }
    }
  }

  return { incoming, outgoing, accepted };
}

export function buildExplorerSummaryFromDataset(ds: TravelDataset): ExplorerPublicSummary {
  const stats = computeTravelStatistics(ds.destinations, ds.trips, ds.journeys);
  const coverage = computeTravelCoverage(ds.destinations, ds.journeys);
  const personality =
    ds.profile.customTravelPersonality && TRAVEL_PERSONALITIES[ds.profile.customTravelPersonality]
      ? TRAVEL_PERSONALITIES[ds.profile.customTravelPersonality]
      : classifyTravelPersonality(stats, coverage, ds.destinations, ds.trips);
  const { achievements, levelInfo } = evaluateAchievements(
    ds.profile.userId,
    stats,
    coverage,
    ds.destinations,
    ds.journeys,
    ds.touristSpots ?? []
  );
  const destMap = new Map(ds.destinations.map((d) => [d.id, d]));
  const currentYear = new Date().getUTCFullYear();
  return {
    userId: ds.profile.userId,
    handle: ds.socialProfile.username,
    displayName: ds.socialProfile.displayName,
    avatarUrl: ds.profile.avatarUrl,
    bio: ds.socialProfile.bio,
    personality: personality.id,
    personalityTitle: personality.title,
    visibility: ds.socialProfile.visibility,
    isRealAccount: true,
    stats: {
      citiesVisited: stats.citiesVisited,
      countriesVisited: stats.countriesVisited,
      flightHours: Math.round(stats.flightHours * 10) / 10,
      totalDistanceKm: Math.round(stats.totalDistanceKm),
      roadTripsCount: stats.numberOfRoadTrips,
      newDestinationsThisYear: ds.destinations.filter(
        (d) => new Date(d.firstVisitedAt).getUTCFullYear() === currentYear
      ).length,
    },
    coverage: {
      countriesVisited: coverage.countriesVisited,
      countryCoveragePercent: coverage.countryCoveragePercent,
      landAreaCoveragePercent: coverage.landAreaCoveragePercent,
      continentsExplored: coverage.continentsExplored,
    },
    timeline: ds.trips
      .slice()
      .sort((a, b) => b.startDate.localeCompare(a.startDate))
      .map((t) => {
        const tripDests = ds.journeys
          .filter((j) => j.tripId === t.id)
          .flatMap((j) => [destMap.get(j.originDestId)?.name, destMap.get(j.destDestId)?.name])
          .filter((n): n is string => Boolean(n));
        return {
          id: t.id,
          title: t.title,
          startDate: t.startDate,
          endDate: t.endDate,
          isInternational: t.isInternational,
          destinations: Array.from(new Set(tripDests)),
        };
      }),
    unlockedAchievements: achievements.filter((a) => Boolean(a.unlockedAt)),
    levelInfo,
  };
}

export function getExplorerPublicSummary(
  rawHandle: string,
  activeDataset?: TravelDataset,
  viewerSession?: AuthSession | null
): ExplorerPublicSummary | null {
  const handle = normalizePublicHandle(decodeURIComponent(rawHandle));
  if (!handle) return null;

  // 1. Check active user dataset
  if (activeDataset && normalizePublicHandle(activeDataset.socialProfile.username) === handle) {
    return buildExplorerSummaryFromDataset(activeDataset);
  }

  // 2. Check other real local registered accounts
  const storedAcc = getStoredAccounts().find((a) => a.publicHandle.toLowerCase() === handle);
  if (storedAcc) {
    const ds = loadAccountDatasetFromStorage(storedAcc.userId);
    const dests = ds?.destinations ?? [];
    const trips = ds?.trips ?? [];
    const journeys = ds?.journeys ?? [];
    const spots = ds?.touristSpots ?? [];
    const stats = computeTravelStatistics(dests, trips, journeys);
    const coverage = computeTravelCoverage(dests, journeys);
    const personality =
      ds?.profile?.customTravelPersonality &&
      TRAVEL_PERSONALITIES[ds.profile.customTravelPersonality]
        ? TRAVEL_PERSONALITIES[ds.profile.customTravelPersonality]
        : classifyTravelPersonality(stats, coverage, dests, trips);
    const { achievements, levelInfo } = evaluateAchievements(
      storedAcc.userId,
      stats,
      coverage,
      dests,
      journeys,
      spots
    );
    const destMap = new Map(dests.map((d) => [d.id, d]));
    const currentYear = new Date().getUTCFullYear();

    // If viewer is an accepted friend, allow friend-level access
    const viewerHandle = viewerSession ? normalizePublicHandle(viewerSession.publicHandle) : '';
    const isAcceptedFriend =
      viewerHandle !== '' &&
      getSocialGraph().some(
        (c) =>
          c.status === 'accepted' &&
          ((c.requesterHandle.toLowerCase() === viewerHandle &&
            c.addresseeHandle.toLowerCase() === handle) ||
            (c.addresseeHandle.toLowerCase() === viewerHandle &&
              c.requesterHandle.toLowerCase() === handle))
      );

    const visibility = ds?.socialProfile?.visibility ?? 'private';
    const effectiveVisibility: ExplorerPublicSummary['visibility'] =
      isAcceptedFriend && visibility === 'private' ? 'friends' : visibility;

    return {
      userId: storedAcc.userId,
      handle: storedAcc.publicHandle,
      displayName: ds?.socialProfile?.displayName || storedAcc.travelerName,
      avatarUrl: ds?.profile?.avatarUrl,
      bio: ds?.socialProfile?.bio || 'Exploring the globe with NOMAD.',
      personality: personality.id,
      personalityTitle: personality.title,
      visibility: effectiveVisibility,
      isRealAccount: true,
      stats: {
        citiesVisited: stats.citiesVisited,
        countriesVisited: stats.countriesVisited,
        flightHours: Math.round(stats.flightHours * 10) / 10,
        totalDistanceKm: Math.round(stats.totalDistanceKm),
        roadTripsCount: stats.numberOfRoadTrips,
        newDestinationsThisYear: dests.filter(
          (d) => new Date(d.firstVisitedAt).getUTCFullYear() === currentYear
        ).length,
      },
      coverage: {
        countriesVisited: coverage.countriesVisited,
        countryCoveragePercent: coverage.countryCoveragePercent,
        landAreaCoveragePercent: coverage.landAreaCoveragePercent,
        continentsExplored: coverage.continentsExplored,
      },
      timeline: trips
        .slice()
        .sort((a, b) => b.startDate.localeCompare(a.startDate))
        .map((t) => {
          const tripDests = journeys
            .filter((j) => j.tripId === t.id)
            .flatMap((j) => {
              const o = destMap.get(j.originDestId);
              const d = destMap.get(j.destDestId);
              return [
                o ? `${o.name}${COUNTRY_BY_ISO2.get(o.countryIso2) ? `, ${COUNTRY_BY_ISO2.get(o.countryIso2)?.name}` : ''}` : undefined,
                d ? `${d.name}${COUNTRY_BY_ISO2.get(d.countryIso2) ? `, ${COUNTRY_BY_ISO2.get(d.countryIso2)?.name}` : ''}` : undefined,
              ];
            })
            .filter((n): n is string => Boolean(n));
          return {
            id: t.id,
            title: t.title,
            startDate: t.startDate,
            endDate: t.endDate,
            isInternational: t.isInternational,
            destinations: Array.from(new Set(tripDests)),
          };
        }),
      unlockedAchievements: achievements.filter((a) => Boolean(a.unlockedAt)),
      levelInfo,
    };
  }

  return null;
}

export function getSuggestedExplorers(
  myHandle: string,
  excludeHandles: Set<string>
): SuggestedExplorer[] {
  const me = normalizePublicHandle(myHandle);
  const suggestions: SuggestedExplorer[] = [];

  for (const acc of getStoredAccounts()) {
    const h = acc.publicHandle.toLowerCase();
    if (h === me || excludeHandles.has(h)) continue;
    const summary = getExplorerPublicSummary(h);
    suggestions.push({
      handle: acc.publicHandle,
      displayName: summary?.displayName || acc.travelerName,
      bio: summary?.bio || 'NOMAD Traveler',
      personality: summary?.personality ?? 'urban_explorer',
      isRealAccount: true,
      stats: summary?.stats ?? {
        citiesVisited: 0,
        countriesVisited: 0,
        flightHours: 0,
        totalDistanceKm: 0,
        roadTripsCount: 0,
        newDestinationsThisYear: 0,
      },
    });
  }

  return suggestions;
}

export function searchRegisteredExplorers(
  query: string,
  myHandle: string
): SuggestedExplorer[] {
  const cleanRaw = query.trim().toLowerCase();
  const cleanHandle = normalizePublicHandle(query);
  const me = normalizePublicHandle(myHandle);
  if (!cleanRaw && !cleanHandle) return [];

  const matches: SuggestedExplorer[] = [];
  for (const acc of getStoredAccounts()) {
    const h = acc.publicHandle.toLowerCase();
    if (h === me) continue;
    const nameMatch = acc.travelerName.toLowerCase().includes(cleanRaw);
    const handleMatch = cleanHandle ? h.includes(cleanHandle) : h.includes(cleanRaw);
    if (!nameMatch && !handleMatch) continue;

    const summary = getExplorerPublicSummary(h);
    matches.push({
      handle: acc.publicHandle,
      displayName: summary?.displayName || acc.travelerName,
      bio: summary?.bio || 'NOMAD Traveler',
      personality: summary?.personality ?? 'urban_explorer',
      isRealAccount: true,
      stats: summary?.stats ?? {
        citiesVisited: 0,
        countriesVisited: 0,
        flightHours: 0,
        totalDistanceKm: 0,
        roadTripsCount: 0,
        newDestinationsThisYear: 0,
      },
    });
  }
  return matches.slice(0, 8);
}
