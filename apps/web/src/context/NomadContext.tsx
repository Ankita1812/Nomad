'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateFirebaseAuthProfile,
} from 'firebase/auth';
import {
  CITIES_REFERENCE,
  COUNTRY_BY_ISO2,
  DEMO_CHALLENGES,
  DEMO_FRIENDSHIPS,
  TRAVEL_PERSONALITIES,
  buildJourneyDedupHash,
  classifyTravelPersonality,
  computeTravelCoverage,
  computeTravelHighlights,
  computeTravelStatistics,
  createDemoTravelDataset,
  estimateFlightDurationMinutes,
  estimateRoadDurationMinutes,
  evaluateAchievements,
  filterDatasetByYear,
  findNearestCity,
  generateTravelInsights,
  haversineDistanceKm,
  parseGoogleTimelineJson,
  parseTravelCsv,
  type Destination,
  type ExplorerLevelInfo,
  type Friendship,
  type ImportConflict,
  type ImportJob,
  type Journey,
  type JourneyType,
  type MomentType,
  type ParsedImportResult,
  type SocialProfile,
  type TouristSpot,
  type TouristSpotCategory,
  type TravelAchievement,
  type TravelChallenge,
  type TravelCoverage,
  type TravelDataset,
  type TravelHighlights,
  type TravelInsight,
  type TravelPersonality,
  type TravelPhoto,
  type TravelStatistics,
  type Trip,
  type UserProfile,
} from '@nomad/core';

import {
  authenticateLocalAccount,
  getActiveAuthSessions,
  getAuthSession,
  getStoredAccounts,
  isHandleAvailable,
  logoutSingleAuthSession,
  normalizePublicHandle,
  registerLocalAccount,
  removeLocalAccount,
  saveAuthSession,
  signInWithLocalOAuth,
  suggestHandleFromName,
  switchActiveAuthSession,
  updateLocalAccountIdentity,
  validateEmail,
  validatePassword,
  validatePublicHandle,
  validateTravelerName,
  type AuthProviderType,
  type AuthResult,
  type AuthSession,
  type OAuthSignInInput,
} from '@/lib/auth';
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase';
import {
  claimUsernameAndCreateUserDocs,
  deleteUserAccountDataInFirestore,
  fetchFriendRequestsFromFirestore,
  getFirebaseUserDoc,
  isUsernameAvailableInFirestore,
  loadUserUniverseFromFirestore,
  respondFriendInviteInFirestore,
  saveUserUniverseToFirestore,
  sendFriendInviteInFirestore,
  updateUsernameInFirestore,
} from '@/lib/firebaseStore';
import {
  buildExplorerSummaryFromDataset,
  getConnectionsForSession,
  getExplorerPublicSummary,
  respondCrossAccountInvite,
  sendCrossAccountInvite,
  SOCIAL_GRAPH_STORAGE_KEY,
  type StoredSocialConnection,
} from '@/lib/socialRegistry';

const STORAGE_KEY = 'nomad_universe_state_v1';

function getAccountStorageKey(userId: string): string {
  return `${STORAGE_KEY}::${userId}`;
}

export interface RegisterAccountInput {
  email: string;
  password: string;
  travelerName: string;
  publicHandle: string;
  homeCityId?: string;
  authProvider?: AuthProviderType;
}

export interface LoginAccountInput {
  identifier: string;
  password: string;
}

interface PersistedState {
  dataset: TravelDataset;
  importJobs: ImportJob[];
  friendships: Friendship[];
  challenges: TravelChallenge[];
  hasVisitedBefore: boolean;
  isAuthenticated?: boolean;
}

export interface CustomCityPlace {
  name: string;
  countryIso2: string;
}

export interface AddJourneyStopInput {
  name: string;
  category: TouristSpotCategory;
  coords?: { lat: number; lng: number };
  reviewNote?: string;
  rating?: number;
  momentType?: MomentType;
}

export interface AddJourneyInput {
  journeyType: JourneyType;
  originCityId: string;
  destCityId: string;
  originCustom?: CustomCityPlace;
  destCustom?: CustomCityPlace;
  startedAt: string;
  endedAt?: string;
  distanceKm?: number;
  durationMinutes?: number;
  tripTitle?: string;
  flightNumber?: string;
  notes?: string;
  isRedEye?: boolean;
  isSunriseArrival?: boolean;
  stops?: AddJourneyStopInput[];
}

export interface AddTouristSpotInput {
  tripId?: string;
  destinationId?: string;
  cityId?: string;
  coords?: { lat: number; lng: number };
  name: string;
  category: TouristSpotCategory;
  visitedAt: string;
  rating?: number;
  reviewNote: string;
  momentType: MomentType;
  photoDataUrls?: string[];
}

export interface PhotoExifInput {
  fileName: string;
  takenAt?: string;
  lat?: number;
  lng?: number;
  caption?: string;
}

interface NomadContextValue {
  ready: boolean;
  session: AuthSession | null;
  activeSessions: AuthSession[];
  isAuthenticated: boolean;
  dataset: TravelDataset;
  hasVisitedBefore: boolean;
  selectedYear: number | null;
  setSelectedYear: (year: number | null) => void;
  availableYears: number[];
  statistics: TravelStatistics;
  lifetimeStatistics: TravelStatistics;
  coverage: TravelCoverage;
  highlights: TravelHighlights;
  personality: TravelPersonality;
  insights: TravelInsight[];
  achievements: TravelAchievement[];
  levelInfo: ExplorerLevelInfo;
  recentUnlockBanner: TravelAchievement | null;
  dismissUnlockBanner: () => void;
  importJobs: ImportJob[];
  friendships: Friendship[];
  incomingFriendRequests: StoredSocialConnection[];
  outgoingFriendRequests: StoredSocialConnection[];
  challenges: TravelChallenge[];
  registerAccount: (input: RegisterAccountInput) => Promise<AuthResult>;
  loginAccount: (input: LoginAccountInput) => Promise<AuthResult>;
  oauthSignIn: (input: OAuthSignInInput) => Promise<AuthResult & { isNewAccount?: boolean }>;
  signInWithGooglePopup: (homeCityId?: string) => Promise<AuthResult & { isNewAccount?: boolean }>;
  switchAccount: (userId: string) => void;
  logoutAccount: (userId?: string) => Promise<void>;
  checkHandleAvailability: (handle: string, excludeUserId?: string) => boolean;
  updateIdentity: (patch: { travelerName: string; publicHandle: string }) => { ok: boolean; error?: string };
  completeOnboarding: (keepDemoIfEmpty?: boolean) => void;
  reopenOnboarding: () => void;
  loadDemoUniverse: () => void;
  startCustomUniverse: (
    displayName: string,
    homeCityId?: string,
    email?: string,
    authProvider?: 'google' | 'apple' | 'email' | 'demo',
    username?: string,
    travelerName?: string
  ) => void;
  addManualCity: (cityId: string, visitedAt?: string) => void;
  addJourney: (input: AddJourneyInput) => { ok: boolean; error?: string };
  deleteJourney: (journeyId: string) => void;
  deleteTrip: (tripId: string) => void;
  updateTrip: (tripId: string, patch: Partial<Pick<Trip, 'title' | 'notes' | 'privacyLevel'>>) => void;
  mergeDestinations: (keepId: string, mergeId: string) => void;
  addTouristSpot: (input: AddTouristSpotInput) => void;
  updateTouristSpot: (
    spotId: string,
    patch: Partial<Pick<TouristSpot, 'name' | 'category' | 'visitedAt' | 'rating' | 'reviewNote' | 'momentType' | 'tripId'>>
  ) => void;
  addPhotosToTouristSpot: (spotId: string, photoDataUrls: string[]) => void;
  removePhotoFromTouristSpot: (spotId: string, photoIdx: number) => void;
  deleteTouristSpot: (spotId: string) => void;
  importGoogleTimeline: (rawJson: string, consentConfirmed: boolean) => ParsedImportResult;
  importCsv: (csvText: string, consentConfirmed: boolean) => ParsedImportResult;
  importPhotoExif: (photos: PhotoExifInput[], consentConfirmed: boolean) => number;
  resolveImportConflict: (
    jobId: string,
    conflictId: string,
    resolution: NonNullable<ImportConflict['resolution']>
  ) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSocialProfile: (patch: Partial<SocialProfile>) => void;
  addFriendInvite: (usernameOrName: string) => void;
  respondToFriendInvite: (connectionId: string, decision: 'accepted' | 'declined') => void;
  createChallenge: (title: string, metricType: TravelChallenge['metricType'], targetValue: number) => void;
  exportAllDataJson: () => string;
  deleteAllUserData: () => void;
}

const NomadContext = createContext<NomadContextValue | null>(null);

function createEmptyDataset(
  displayName = 'Explorer',
  homeCityId?: string,
  email?: string,
  authProvider: 'google' | 'apple' | 'email' | 'demo' = 'email',
  username?: string,
  travelerName?: string,
  explicitUserId?: string
): TravelDataset {
  const userId = explicitUserId || `user-${Date.now().toString(36)}`;
  const homeCity = CITIES_REFERENCE.find((c) => c.id === homeCityId);
  const destinations: Destination[] = [];

  let homeDestId: string | undefined;
  if (homeCity) {
    homeDestId = `dest-${homeCity.id}`;
    destinations.push({
      id: homeDestId,
      userId,
      cityId: homeCity.id,
      countryIso2: homeCity.countryIso2,
      name: homeCity.name,
      stateProvince: homeCity.stateProvince,
      coords: homeCity.coords,
      timezone: homeCity.timezone,
      utcOffsetHours: homeCity.utcOffsetHours,
      isCapital: homeCity.isCapital,
      isIsland: homeCity.isIsland,
      terrainTags: homeCity.terrainTags,
      firstVisitedAt: new Date().toISOString(),
      lastVisitedAt: new Date().toISOString(),
      visitCount: 1,
      dataSource: 'manual',
      dataConfidence: 1.0,
      verificationStatus: 'manual',
    });
  }

  const resolvedTraveler = travelerName?.trim() || displayName.trim() || 'Explorer';
  const sanitizedHandle =
    normalizePublicHandle(username ?? '') ||
    resolvedTraveler.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') ||
    'nomad.traveler';

  return {
    profile: {
      userId,
      travelerName: resolvedTraveler,
      displayName: resolvedTraveler,
      email,
      authProvider,
      homeCityId: homeDestId,
      homeCityName: homeCity?.name,
      homeCoords: homeCity?.coords,
      homeMaskRadiusKm: 25,
      explorerLevel: 1,
      explorerXp: 0,
      travelPersonality: 'urban_explorer',
      onboardingCompleted: false,
      isDemoActive: false,
    },
    socialProfile: {
      userId,
      username: sanitizedHandle,
      displayName: resolvedTraveler,
      bio: 'Mapping my personal travel universe with NOMAD.',
      visibility: 'private',
      showCountries: true,
      showCities: true,
      showDistances: true,
      showWrapped: true,
      showExactRoutes: false,
    },
    destinations,
    trips: [],
    journeys: [],
    photos: [],
    touristSpots: [],
  };
}

function mapFirebaseAuthError(err: unknown): { error: string; field?: AuthResult['field'] } {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return {
        error: 'An account with this email already exists. Try logging in instead.',
        field: 'email',
      };
    case 'auth/invalid-email':
      return { error: 'Please enter a valid email address.', field: 'email' };
    case 'auth/weak-password':
      return { error: 'Password must be at least 6 characters.', field: 'password' };
    case 'auth/user-not-found':
      return { error: 'No NOMAD account found for that email address.', field: 'identifier' };
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return { error: 'Incorrect email or password. Please try again.', field: 'password' };
    case 'auth/too-many-requests':
      return { error: 'Too many attempts. Please wait a moment and try again.' };
    case 'auth/popup-closed-by-user':
      return { error: 'Google sign-in popup was closed before completing.' };
    case 'auth/operation-not-allowed':
      return {
        error:
          'This sign-in method is not enabled in Firebase Console → Authentication → Sign-in method.',
      };
    default:
      return {
        error: err instanceof Error ? err.message : 'Authentication failed. Please try again.',
      };
  }
}

export function NomadProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeSessions, setActiveSessions] = useState<AuthSession[]>([]);
  const [socialTick, setSocialTick] = useState(0);
  const [remoteConnections, setRemoteConnections] = useState<{
    incoming: StoredSocialConnection[];
    outgoing: StoredSocialConnection[];
    accepted: StoredSocialConnection[];
  }>({ incoming: [], outgoing: [], accepted: [] });
  const [dataset, setDataset] = useState<TravelDataset>(() => createDemoTravelDataset());
  const [importJobs, setImportJobs] = useState<ImportJob[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [challenges, setChallenges] = useState<TravelChallenge[]>(DEMO_CHALLENGES);
  const [hasVisitedBefore, setHasVisitedBefore] = useState(false);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [recentUnlockBanner, setRecentUnlockBanner] = useState<TravelAchievement | null>(null);
  const skipNextRemoteSyncRef = useRef(false);

  const stripSeededFriendships = useCallback((list?: Friendship[]): Friendship[] => {
    return (list ?? []).filter(
      (f) => f.requesterId !== 'demo-user-nomad' && !f.addresseeId.startsWith('friend-')
    );
  }, []);

  const stripSeededChallenges = useCallback((list?: TravelChallenge[]): TravelChallenge[] => {
    return (list ?? []).filter((c) => c.creatorId !== 'demo-user-nomad');
  }, []);

  const loadAccountIntoState = useCallback((targetSession: AuthSession) => {
    setSession(targetSession);
    const accountRaw = window.localStorage.getItem(getAccountStorageKey(targetSession.userId));
    if (accountRaw) {
      const parsed = JSON.parse(accountRaw) as PersistedState;
      if (parsed.dataset && parsed.dataset.profile) {
        const resolvedTraveler =
          parsed.dataset.profile.travelerName ||
          parsed.dataset.profile.displayName ||
          targetSession.travelerName;
        const resolvedHandle =
          parsed.dataset.socialProfile?.username || targetSession.publicHandle;
        setDataset({
          ...parsed.dataset,
          profile: {
            ...parsed.dataset.profile,
            travelerName: resolvedTraveler,
            displayName: resolvedTraveler,
            email: parsed.dataset.profile.email || targetSession.email,
            onboardingCompleted: true,
          },
          socialProfile: {
            ...parsed.dataset.socialProfile,
            username: resolvedHandle,
            displayName: resolvedTraveler,
          },
        });
        setImportJobs(parsed.importJobs ?? []);
        setFriendships(stripSeededFriendships(parsed.friendships));
        setChallenges(stripSeededChallenges(parsed.challenges));
        setHasVisitedBefore(Boolean(parsed.hasVisitedBefore));
        return;
      }
    }
    const storedAccount = getStoredAccounts().find((a) => a.userId === targetSession.userId);
    const fresh = createEmptyDataset(
      targetSession.travelerName,
      storedAccount?.homeCityId,
      targetSession.email,
      targetSession.authProvider,
      targetSession.publicHandle,
      targetSession.travelerName,
      targetSession.userId
    );
    fresh.profile.onboardingCompleted = true;
    setDataset(fresh);
    setImportJobs([]);
    setFriendships([]);
    setChallenges(DEMO_CHALLENGES);
    setHasVisitedBefore(true);
  }, [stripSeededFriendships, stripSeededChallenges]);

  const refreshRemoteConnections = useCallback(async (uid: string) => {
    if (!isFirebaseConfigured()) return;
    const reqs = await fetchFriendRequestsFromFirestore(uid);
    setRemoteConnections(reqs);
  }, []);

  useEffect(() => {
    const firebaseAuth = isFirebaseConfigured() ? getFirebaseAuth() : null;
    if (!firebaseAuth) {
      try {
        const sessionsList = getActiveAuthSessions();
        setActiveSessions(sessionsList);
        const existingSession = getAuthSession();
        if (existingSession) {
          loadAccountIntoState(existingSession);
        } else {
          const raw = window.localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as PersistedState;
            if (parsed.dataset && parsed.dataset.profile) {
              setDataset(parsed.dataset);
              setImportJobs(parsed.importJobs ?? []);
              setFriendships(stripSeededFriendships(parsed.friendships));
              setChallenges(stripSeededChallenges(parsed.challenges));
              setHasVisitedBefore(Boolean(parsed.hasVisitedBefore));
            }
          }
        }
      } catch {
        // Fallback safely to demo dataset
      } finally {
        setReady(true);
      }
      return;
    }

    const unsubscribe = onAuthStateChanged(firebaseAuth, async (fbUser) => {
      try {
        if (fbUser) {
          const [userDoc, remoteUniverse] = await Promise.all([
            getFirebaseUserDoc(fbUser.uid),
            loadUserUniverseFromFirestore(fbUser.uid),
          ]);

          const email = (userDoc?.email || fbUser.email || '').toLowerCase();
          const travelerName =
            userDoc?.travelerName ||
            fbUser.displayName ||
            email.split('@')[0] ||
            'Explorer';
          const publicHandle =
            userDoc?.publicHandle ||
            normalizePublicHandle(
              remoteUniverse?.dataset?.socialProfile?.username ||
                suggestHandleFromName(travelerName)
            );

          const fbSession: AuthSession = {
            userId: fbUser.uid,
            email,
            travelerName,
            publicHandle,
            authProvider:
              userDoc?.authProvider ??
              (fbUser.providerData[0]?.providerId === 'google.com' ? 'google' : 'email'),
            signedInAt: new Date().toISOString(),
          };
          saveAuthSession(fbSession);
          setActiveSessions(getActiveAuthSessions());
          setSession(fbSession);

          if (remoteUniverse) {
            skipNextRemoteSyncRef.current = true;
            setDataset({
              ...remoteUniverse.dataset,
              profile: {
                ...remoteUniverse.dataset.profile,
                userId: fbUser.uid,
                travelerName,
                displayName: travelerName,
                email,
                onboardingCompleted: true,
              },
              socialProfile: {
                ...remoteUniverse.dataset.socialProfile,
                userId: fbUser.uid,
                username: publicHandle,
                displayName: travelerName,
              },
            });
            setImportJobs(remoteUniverse.importJobs ?? []);
            setFriendships(stripSeededFriendships(remoteUniverse.friendships));
            setChallenges(stripSeededChallenges(remoteUniverse.challenges));
            setHasVisitedBefore(Boolean(remoteUniverse.hasVisitedBefore));
          } else {
            // Migrate any local non-demo data into Firestore on first Firebase login
            let migratedDataset: TravelDataset | null = null;
            let migratedJobs: ImportJob[] = [];
            let migratedChallenges: TravelChallenge[] = DEMO_CHALLENGES;
            try {
              const localRaw =
                window.localStorage.getItem(getAccountStorageKey(fbUser.uid)) ??
                window.localStorage.getItem(STORAGE_KEY);
              if (localRaw) {
                const parsed = JSON.parse(localRaw) as PersistedState;
                if (parsed?.dataset && !parsed.dataset.profile?.isDemoActive) {
                  migratedDataset = {
                    ...parsed.dataset,
                    profile: {
                      ...parsed.dataset.profile,
                      userId: fbUser.uid,
                      travelerName,
                      displayName: travelerName,
                      email,
                      onboardingCompleted: true,
                    },
                    socialProfile: {
                      ...parsed.dataset.socialProfile,
                      userId: fbUser.uid,
                      username: publicHandle,
                      displayName: travelerName,
                    },
                  };
                  migratedJobs = parsed.importJobs ?? [];
                  migratedChallenges = stripSeededChallenges(parsed.challenges);
                }
              }
            } catch {
              migratedDataset = null;
            }

            const initDataset =
              migratedDataset ??
              createEmptyDataset(
                travelerName,
                userDoc?.homeCityId,
                email,
                fbSession.authProvider,
                publicHandle,
                travelerName,
                fbUser.uid
              );
            initDataset.profile.onboardingCompleted = true;

            skipNextRemoteSyncRef.current = true;
            setDataset(initDataset);
            setImportJobs(migratedJobs);
            setFriendships([]);
            setChallenges(migratedChallenges);
            setHasVisitedBefore(true);

            await claimUsernameAndCreateUserDocs({
              uid: fbUser.uid,
              email,
              travelerName,
              handle: publicHandle,
              homeCityId: userDoc?.homeCityId,
              authProvider: fbSession.authProvider,
              universe: {
                dataset: initDataset,
                importJobs: migratedJobs,
                friendships: [],
                challenges: migratedChallenges,
                hasVisitedBefore: true,
              },
              explorerSummary: buildExplorerSummaryFromDataset(initDataset),
            });
          }

          await refreshRemoteConnections(fbUser.uid);
        } else {
          setSession(null);
          setRemoteConnections({ incoming: [], outgoing: [], accepted: [] });
          const raw = window.localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as PersistedState;
            if (parsed.dataset && parsed.dataset.profile) {
              setDataset(parsed.dataset);
              setImportJobs(parsed.importJobs ?? []);
              setFriendships(stripSeededFriendships(parsed.friendships));
              setChallenges(stripSeededChallenges(parsed.challenges));
              setHasVisitedBefore(Boolean(parsed.hasVisitedBefore));
            }
          }
        }
      } catch {
        // Fallback gracefully
      } finally {
        setReady(true);
      }
    });

    return () => unsubscribe();
  }, [loadAccountIntoState, refreshRemoteConnections, stripSeededChallenges, stripSeededFriendships]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SOCIAL_GRAPH_STORAGE_KEY || e.key === null) {
        setSocialTick((t) => t + 1);
      }
      if (e.key === 'nomad_active_sessions_v1' || e.key === 'nomad_auth_session_v1' || e.key === null) {
        setActiveSessions(getActiveAuthSessions());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      const payload: PersistedState = {
        dataset,
        importJobs,
        friendships,
        challenges,
        hasVisitedBefore,
        isAuthenticated: Boolean(session),
      };
      const key = session ? getAccountStorageKey(session.userId) : STORAGE_KEY;
      window.localStorage.setItem(key, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues gracefully
    }

    if (!session || !isFirebaseConfigured()) return;
    if (skipNextRemoteSyncRef.current) {
      skipNextRemoteSyncRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      void saveUserUniverseToFirestore(
        session.userId,
        {
          dataset,
          importJobs,
          friendships,
          challenges,
          hasVisitedBefore,
        },
        buildExplorerSummaryFromDataset(dataset)
      ).catch(() => {
        // Offline or transient Firestore error: local cache remains intact
      });
    }, 650);

    return () => window.clearTimeout(timer);
  }, [ready, session, dataset, importJobs, friendships, challenges, hasVisitedBefore]);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (const j of dataset.journeys) {
      const y = new Date(j.startedAt).getUTCFullYear();
      if (!Number.isNaN(y)) years.add(y);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [dataset.journeys]);

  const sliced = useMemo(
    () =>
      filterDatasetByYear(
        dataset.destinations,
        dataset.trips,
        dataset.journeys,
        selectedYear
      ),
    [dataset.destinations, dataset.trips, dataset.journeys, selectedYear]
  );

  const statistics = useMemo(
    () => computeTravelStatistics(sliced.destinations, sliced.trips, sliced.journeys),
    [sliced]
  );

  const lifetimeStatistics = useMemo(
    () =>
      computeTravelStatistics(
        dataset.destinations,
        dataset.trips,
        dataset.journeys
      ),
    [dataset.destinations, dataset.trips, dataset.journeys]
  );

  const coverage = useMemo(
    () => computeTravelCoverage(sliced.destinations, sliced.journeys),
    [sliced]
  );

  const lifetimeCoverage = useMemo(
    () => computeTravelCoverage(dataset.destinations, dataset.journeys),
    [dataset.destinations, dataset.journeys]
  );

  const highlights = useMemo(
    () =>
      computeTravelHighlights(
        dataset.profile,
        sliced.destinations,
        sliced.trips,
        sliced.journeys
      ),
    [dataset.profile, sliced]
  );

  const personality = useMemo(() => {
    if (
      dataset.profile.customTravelPersonality &&
      TRAVEL_PERSONALITIES[dataset.profile.customTravelPersonality]
    ) {
      return TRAVEL_PERSONALITIES[dataset.profile.customTravelPersonality];
    }
    return classifyTravelPersonality(
      lifetimeStatistics,
      lifetimeCoverage,
      dataset.destinations,
      dataset.trips
    );
  }, [
    dataset.profile.customTravelPersonality,
    lifetimeStatistics,
    lifetimeCoverage,
    dataset.destinations,
    dataset.trips,
  ]);

  const insights = useMemo(
    () => generateTravelInsights(statistics, coverage, highlights),
    [statistics, coverage, highlights]
  );

  const { achievements, levelInfo } = useMemo(
    () =>
      evaluateAchievements(
        dataset.profile.userId,
        lifetimeStatistics,
        lifetimeCoverage,
        dataset.destinations,
        dataset.journeys,
        dataset.touristSpots ?? []
      ),
    [
      dataset.profile.userId,
      lifetimeStatistics,
      lifetimeCoverage,
      dataset.destinations,
      dataset.journeys,
      dataset.touristSpots,
    ]
  );

  const completeOnboarding = useCallback((keepDemoIfEmpty = true) => {
    setHasVisitedBefore(true);
    setDataset((prev) => {
      if (prev.destinations.length === 0 && prev.journeys.length === 0 && keepDemoIfEmpty) {
        const demo = createDemoTravelDataset();
        return {
          ...demo,
          profile: {
            ...demo.profile,
            displayName: prev.profile.displayName || demo.profile.displayName,
            onboardingCompleted: true,
            isDemoActive: true,
          },
        };
      }
      return {
        ...prev,
        profile: { ...prev.profile, onboardingCompleted: true },
      };
    });
  }, []);

  const reopenOnboarding = useCallback(() => {
    setDataset((prev) => ({
      ...prev,
      profile: { ...prev.profile, onboardingCompleted: false },
    }));
  }, []);

  const loadDemoUniverse = useCallback(() => {
    const demo = createDemoTravelDataset();
    setDataset(demo);
    setFriendships(DEMO_FRIENDSHIPS);
    setChallenges(DEMO_CHALLENGES);
    setSelectedYear(null);
    setHasVisitedBefore(true);
  }, []);

  const startCustomUniverse = useCallback(
    (
      displayName: string,
      homeCityId?: string,
      email?: string,
      authProvider?: 'google' | 'apple' | 'email' | 'demo',
      username?: string,
      travelerName?: string
    ) => {
      setDataset(
        createEmptyDataset(displayName, homeCityId, email, authProvider, username, travelerName)
      );
      setImportJobs([]);
      setFriendships([]);
      setSelectedYear(null);
    },
    []
  );

  const ensureCityDestination = useCallback(
    (prevDests: Destination[], userId: string, cityId: string, visitedAt: string): { dest: Destination; list: Destination[] } => {
      const city = CITIES_REFERENCE.find((c) => c.id === cityId);
      if (!city) {
        throw new Error('Selected city was not found in reference directory.');
      }
      const existingIdx = prevDests.findIndex(
        (d) => d.cityId === city.id || (d.name.toLowerCase() === city.name.toLowerCase() && d.countryIso2 === city.countryIso2)
      );
      if (existingIdx >= 0) {
        const existing = prevDests[existingIdx];
        const updated: Destination = {
          ...existing,
          visitCount: existing.visitCount + 1,
          lastVisitedAt: visitedAt > existing.lastVisitedAt ? visitedAt : existing.lastVisitedAt,
          firstVisitedAt: visitedAt < existing.firstVisitedAt ? visitedAt : existing.firstVisitedAt,
        };
        const nextList = [...prevDests];
        nextList[existingIdx] = updated;
        return { dest: updated, list: nextList };
      }

      const created: Destination = {
        id: `dest-${city.id}-${Date.now().toString(36)}`,
        userId,
        cityId: city.id,
        countryIso2: city.countryIso2,
        name: city.name,
        stateProvince: city.stateProvince,
        coords: city.coords,
        timezone: city.timezone,
        utcOffsetHours: city.utcOffsetHours,
        isCapital: city.isCapital,
        isIsland: city.isIsland,
        terrainTags: city.terrainTags,
        firstVisitedAt: visitedAt,
        lastVisitedAt: visitedAt,
        visitCount: 1,
        dataSource: 'manual',
        dataConfidence: 1.0,
        verificationStatus: 'manual',
      };
      return { dest: created, list: [...prevDests, created] };
    },
    []
  );

  const addManualCity = useCallback(
    (cityId: string, visitedAt = new Date().toISOString()) => {
      setDataset((prev) => {
        const base = prev.profile.isDemoActive
          ? createEmptyDataset(prev.profile.displayName, prev.profile.homeCityId)
          : prev;
        const { list } = ensureCityDestination(base.destinations, base.profile.userId, cityId, visitedAt);
        return {
          ...base,
          profile: { ...base.profile, isDemoActive: false },
          destinations: list,
        };
      });
    },
    [ensureCityDestination]
  );

  const ensureCustomCityDestination = useCallback(
    (
      prevDests: Destination[],
      userId: string,
      place: CustomCityPlace,
      visitedAt: string
    ): { dest: Destination; list: Destination[] } => {
      const cleanName = place.name.trim();
      const iso = place.countryIso2.toUpperCase();
      const existingIdx = prevDests.findIndex(
        (d) =>
          d.name.toLowerCase() === cleanName.toLowerCase() &&
          d.countryIso2.toUpperCase() === iso
      );
      if (existingIdx >= 0) {
        const existing = prevDests[existingIdx];
        const updated: Destination = {
          ...existing,
          visitCount: existing.visitCount + 1,
          lastVisitedAt: visitedAt > existing.lastVisitedAt ? visitedAt : existing.lastVisitedAt,
          firstVisitedAt: visitedAt < existing.firstVisitedAt ? visitedAt : existing.firstVisitedAt,
        };
        const nextList = [...prevDests];
        nextList[existingIdx] = updated;
        return { dest: updated, list: nextList };
      }

      const refMatch = CITIES_REFERENCE.find(
        (c) =>
          c.name.toLowerCase() === cleanName.toLowerCase() &&
          c.countryIso2.toUpperCase() === iso
      );
      if (refMatch) {
        return ensureCityDestination(prevDests, userId, refMatch.id, visitedAt);
      }

      const country = COUNTRY_BY_ISO2.get(iso);
      const baseLat = country?.centroid.lat ?? 20;
      const baseLng = country?.centroid.lng ?? 0;
      let hash = 0;
      for (let i = 0; i < cleanName.length; i++) {
        hash = (hash * 31 + cleanName.charCodeAt(i)) % 1000;
      }
      const coords = {
        lat: baseLat + ((hash % 40) - 20) * 0.035,
        lng: baseLng + (((hash >> 4) % 40) - 20) * 0.035,
      };
      const created: Destination = {
        id: `dest-custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        userId,
        countryIso2: iso,
        name: cleanName,
        coords,
        timezone: 'UTC',
        utcOffsetHours: Math.round(coords.lng / 15),
        isCapital: false,
        isIsland: false,
        terrainTags: ['custom'],
        firstVisitedAt: visitedAt,
        lastVisitedAt: visitedAt,
        visitCount: 1,
        dataSource: 'manual',
        dataConfidence: 0.9,
        verificationStatus: 'manual',
      };
      return { dest: created, list: [...prevDests, created] };
    },
    [ensureCityDestination]
  );

  const addJourney = useCallback(
    (input: AddJourneyInput): { ok: boolean; error?: string } => {
      const refOrigin = input.originCustom
        ? undefined
        : CITIES_REFERENCE.find((c) => c.id === input.originCityId);
      const refDest = input.destCustom
        ? undefined
        : CITIES_REFERENCE.find((c) => c.id === input.destCityId);

      const originName = input.originCustom?.name.trim() || refOrigin?.name || '';
      const originIso = input.originCustom?.countryIso2.toUpperCase() || refOrigin?.countryIso2 || '';
      const destName = input.destCustom?.name.trim() || refDest?.name || '';
      const destIso = input.destCustom?.countryIso2.toUpperCase() || refDest?.countryIso2 || '';

      if (!originName || !originIso || !destName || !destIso) {
        return { ok: false, error: 'Please select or enter both origin and destination cities.' };
      }
      if (originName.toLowerCase() === destName.toLowerCase() && originIso === destIso) {
        return { ok: false, error: 'Origin and destination must be different cities.' };
      }

      const originCoords =
        refOrigin?.coords ?? COUNTRY_BY_ISO2.get(originIso)?.centroid ?? { lat: 20, lng: 0 };
      const destCoords =
        refDest?.coords ?? COUNTRY_BY_ISO2.get(destIso)?.centroid ?? { lat: 20, lng: 0 };

      const startedIso = input.startedAt.includes('T')
        ? input.startedAt
        : `${input.startedAt}T09:00:00Z`;
      const dedupHash = buildJourneyDedupHash(
        input.journeyType,
        originName,
        destName,
        startedIso
      );

      let duplicateFound = false;
      setDataset((prev) => {
        const base = prev.profile.isDemoActive
          ? createEmptyDataset(prev.profile.displayName, prev.profile.homeCityId)
          : prev;

        if (base.journeys.some((j) => j.dedupHash === dedupHash)) {
          duplicateFound = true;
          return prev;
        }

        const step1 = input.originCustom
          ? ensureCustomCityDestination(base.destinations, base.profile.userId, input.originCustom, startedIso)
          : ensureCityDestination(base.destinations, base.profile.userId, refOrigin!.id, startedIso);
        const step2 = input.destCustom
          ? ensureCustomCityDestination(step1.list, base.profile.userId, input.destCustom, startedIso)
          : ensureCityDestination(step1.list, base.profile.userId, refDest!.id, startedIso);

        const distanceKm =
          input.distanceKm && input.distanceKm > 0
            ? input.distanceKm
            : haversineDistanceKm(originCoords, destCoords);

        const isDurationEstimated = !input.durationMinutes || input.durationMinutes <= 0;
        const durationMinutes = !isDurationEstimated
          ? input.durationMinutes!
          : input.journeyType === 'flight'
          ? estimateFlightDurationMinutes(distanceKm)
          : estimateRoadDurationMinutes(distanceKm);

        const tripId = `trip-${Date.now().toString(36)}`;
        const newTrip: Trip = {
          id: tripId,
          userId: base.profile.userId,
          title: input.tripTitle?.trim() || `${originName} → ${destName}`,
          startDate: startedIso.slice(0, 10),
          endDate: (input.endedAt ?? startedIso).slice(0, 10),
          isInternational: originIso !== destIso,
          notes: input.notes,
          privacyLevel: 'private',
          dataSource: 'manual',
          verificationStatus: 'manual',
        };

        const journeyId = `jrn-${Date.now().toString(36)}`;
        const newJourney: Journey = {
          id: journeyId,
          userId: base.profile.userId,
          tripId,
          journeyType: input.journeyType,
          originDestId: step1.dest.id,
          destDestId: step2.dest.id,
          startedAt: startedIso,
          endedAt: input.endedAt,
          distanceKm,
          durationMinutes,
          isDurationEstimated,
          dataSource: 'manual',
          dataConfidence: 1.0,
          verificationStatus: isDurationEstimated ? 'estimated' : 'manual',
          dedupHash,
          flight:
            input.journeyType === 'flight'
              ? {
                  journeyId,
                  flightNumber: input.flightNumber,
                  originIata: refOrigin?.iataCode,
                  destIata: refDest?.iataCode,
                  isRedEye: input.isRedEye,
                  isSunriseArrival: input.isSunriseArrival,
                }
              : undefined,
          roadTrip:
            input.journeyType === 'road'
              ? {
                  journeyId,
                  vehicleType: 'Car',
                  scenicTags: refDest?.terrainTags ?? ['road'],
                  isDistanceEstimated: !input.distanceKm,
                }
              : undefined,
        };

        const newStops: TouristSpot[] = (input.stops ?? [])
          .filter((stop) => stop.name.trim().length > 0)
          .map((stop, idx) => {
            const angle = idx * 1.4;
            const stopCoords = stop.coords ?? {
              lat: destCoords.lat + 0.12 * Math.sin(angle + 0.4),
              lng: destCoords.lng + 0.14 * Math.cos(angle + 0.4),
            };
            return {
              id: `spot-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
              userId: base.profile.userId,
              tripId,
              destinationId: step2.dest.id,
              coords: stopCoords,
              name: stop.name.trim(),
              category: stop.category,
              visitedAt: (input.endedAt ?? startedIso).slice(0, 10),
              rating: stop.rating,
              reviewNote: (stop.reviewNote ?? '').trim(),
              momentType: stop.momentType ?? 'standard',
              photoDataUrls: [],
              dataSource: 'manual',
              verificationStatus: 'manual',
            };
          });

        return {
          ...base,
          profile: { ...base.profile, isDemoActive: false },
          destinations: step2.list,
          trips: [newTrip, ...base.trips],
          journeys: [newJourney, ...base.journeys],
          touristSpots: [...newStops, ...(base.touristSpots ?? [])],
        };
      });

      if (duplicateFound) {
        return { ok: false, error: 'A matching journey on this route and date already exists.' };
      }
      return { ok: true };
    },
    [ensureCityDestination, ensureCustomCityDestination]
  );

  const deleteJourney = useCallback((journeyId: string) => {
    setDataset((prev) => ({
      ...prev,
      journeys: prev.journeys.filter((j) => j.id !== journeyId),
    }));
  }, []);

  const deleteTrip = useCallback((tripId: string) => {
    setDataset((prev) => ({
      ...prev,
      trips: prev.trips.filter((t) => t.id !== tripId),
      journeys: prev.journeys.filter((j) => j.tripId !== tripId),
    }));
  }, []);

  const updateTrip = useCallback(
    (tripId: string, patch: Partial<Pick<Trip, 'title' | 'notes' | 'privacyLevel'>>) => {
      setDataset((prev) => ({
        ...prev,
        trips: prev.trips.map((t) => (t.id === tripId ? { ...t, ...patch } : t)),
      }));
    },
    []
  );

  const mergeDestinations = useCallback((keepId: string, mergeId: string) => {
    if (keepId === mergeId) return;
    setDataset((prev) => {
      const keep = prev.destinations.find((d) => d.id === keepId);
      const merge = prev.destinations.find((d) => d.id === mergeId);
      if (!keep || !merge) return prev;

      const updatedKeep: Destination = {
        ...keep,
        visitCount: keep.visitCount + merge.visitCount,
        firstVisitedAt:
          merge.firstVisitedAt < keep.firstVisitedAt ? merge.firstVisitedAt : keep.firstVisitedAt,
        lastVisitedAt:
          merge.lastVisitedAt > keep.lastVisitedAt ? merge.lastVisitedAt : keep.lastVisitedAt,
      };

      return {
        ...prev,
        destinations: prev.destinations
          .filter((d) => d.id !== mergeId)
          .map((d) => (d.id === keepId ? updatedKeep : d)),
        journeys: prev.journeys.map((j) => ({
          ...j,
          originDestId: j.originDestId === mergeId ? keepId : j.originDestId,
          destDestId: j.destDestId === mergeId ? keepId : j.destDestId,
        })),
      };
    });
  }, []);

  const commitImportResult = useCallback(
    (sourceType: ImportJob['sourceType'], result: ParsedImportResult) => {
      const job: ImportJob = {
        id: `job-${Date.now().toString(36)}`,
        userId: dataset.profile.userId,
        sourceType,
        status: result.conflicts.length > 0 ? 'needs_review' : 'completed',
        consentConfirmedAt: new Date().toISOString(),
        recordsParsed: result.recordsParsed,
        duplicatesSkipped: result.duplicatesSkipped,
        conflicts: result.conflicts,
        createdAt: new Date().toISOString(),
        completedAt: result.conflicts.length === 0 ? new Date().toISOString() : undefined,
      };
      setImportJobs((prev) => [job, ...prev]);

      setDataset((prev) => {
        const base = prev.profile.isDemoActive
          ? createEmptyDataset(prev.profile.displayName, prev.profile.homeCityId)
          : prev;
        return {
          ...base,
          profile: { ...base.profile, isDemoActive: false },
          destinations: [...base.destinations, ...result.destinations],
          trips: [...result.trips, ...base.trips],
          journeys: [...result.journeys, ...base.journeys],
        };
      });
    },
    [dataset.profile.userId]
  );

  const importGoogleTimeline = useCallback(
    (rawJson: string, consentConfirmed: boolean): ParsedImportResult => {
      if (!consentConfirmed) {
        throw new Error('Explicit user consent is required before importing Google Maps Timeline data.');
      }
      const base = dataset.profile.isDemoActive
        ? createEmptyDataset(dataset.profile.displayName, dataset.profile.homeCityId)
        : dataset;
      const res = parseGoogleTimelineJson(
        base.profile.userId,
        rawJson,
        base.destinations,
        base.journeys
      );
      commitImportResult('google_timeline', res);
      return res;
    },
    [dataset, commitImportResult]
  );

  const importCsv = useCallback(
    (csvText: string, consentConfirmed: boolean): ParsedImportResult => {
      if (!consentConfirmed) {
        throw new Error('Explicit user consent is required before importing CSV records.');
      }
      const base = dataset.profile.isDemoActive
        ? createEmptyDataset(dataset.profile.displayName, dataset.profile.homeCityId)
        : dataset;
      const res = parseTravelCsv(base.profile.userId, csvText, base.destinations, base.journeys);
      commitImportResult('csv_import', res);
      return res;
    },
    [dataset, commitImportResult]
  );

  const importPhotoExif = useCallback(
    (photos: PhotoExifInput[], consentConfirmed: boolean): number => {
      if (!consentConfirmed) return 0;
      let addedCount = 0;

      setDataset((prev) => {
        const base = prev.profile.isDemoActive
          ? createEmptyDataset(prev.profile.displayName, prev.profile.homeCityId)
          : prev;
        const nextDests = [...base.destinations];
        const nextPhotos: TravelPhoto[] = [...base.photos];

        for (const p of photos) {
          if (typeof p.lat === 'number' && typeof p.lng === 'number') {
            const nearest = findNearestCity(p.lat, p.lng, 80);
            const taken = p.takenAt ?? new Date().toISOString();
            let dest = nextDests.find(
              (d) =>
                (nearest && d.cityId === nearest.city.id) ||
                haversineDistanceKm(d.coords, { lat: p.lat!, lng: p.lng! }) < 30
            );
            if (!dest) {
              dest = {
                id: `dest-exif-${Date.now().toString(36)}-${addedCount}`,
                userId: base.profile.userId,
                cityId: nearest?.city.id,
                countryIso2: nearest?.city.countryIso2 ?? 'US',
                name: nearest?.city.name ?? `Photo Pin (${p.lat.toFixed(2)}, ${p.lng.toFixed(2)})`,
                stateProvince: nearest?.city.stateProvince,
                coords: nearest?.city.coords ?? { lat: p.lat, lng: p.lng },
                timezone: nearest?.city.timezone ?? 'UTC',
                utcOffsetHours: nearest?.city.utcOffsetHours ?? Math.round(p.lng / 15),
                isCapital: nearest?.city.isCapital ?? false,
                isIsland: nearest?.city.isIsland ?? false,
                terrainTags: nearest?.city.terrainTags ?? [],
                firstVisitedAt: taken,
                lastVisitedAt: taken,
                visitCount: 1,
                dataSource: 'exif_photo',
                dataConfidence: 0.94,
                verificationStatus: 'imported',
              };
              nextDests.push(dest);
            }
            nextPhotos.push({
              id: `photo-${Date.now().toString(36)}-${addedCount}`,
              userId: base.profile.userId,
              destinationId: dest.id,
              storagePath: `local-exif://${p.fileName}`,
              takenAt: taken,
              exifCoords: { lat: p.lat, lng: p.lng },
              caption: p.caption ?? p.fileName,
              consentGranted: true,
            });
            addedCount += 1;
          }
        }

        return {
          ...base,
          profile: { ...base.profile, isDemoActive: false },
          destinations: nextDests,
          photos: nextPhotos,
        };
      });

      return addedCount;
    },
    []
  );

  const resolveImportConflict = useCallback(
    (jobId: string, conflictId: string, resolution: NonNullable<ImportConflict['resolution']>) => {
      setImportJobs((prev) =>
        prev.map((job) => {
          if (job.id !== jobId) return job;
          const updatedConflicts = job.conflicts.map((c) =>
            c.id === conflictId ? { ...c, resolution } : c
          );
          const allResolved = updatedConflicts.every((c) => Boolean(c.resolution));
          return {
            ...job,
            conflicts: updatedConflicts,
            status: allResolved ? 'completed' : 'needs_review',
            completedAt: allResolved ? new Date().toISOString() : job.completedAt,
          };
        })
      );
    },
    []
  );

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setDataset((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const updateSocialProfile = useCallback((patch: Partial<SocialProfile>) => {
    setDataset((prev) => ({
      ...prev,
      socialProfile: { ...prev.socialProfile, ...patch },
    }));
  }, []);

  const mySocialIdentity = useMemo(
    () => ({
      userId: session?.userId ?? dataset.profile.userId,
      publicHandle: session?.publicHandle ?? dataset.socialProfile.username ?? 'explorer',
    }),
    [session, dataset.profile.userId, dataset.socialProfile.username]
  );

  const crossAccountConnections = useMemo(() => {
    if (!ready) {
      return {
        incoming: [] as StoredSocialConnection[],
        outgoing: [] as StoredSocialConnection[],
        accepted: [] as StoredSocialConnection[],
      };
    }
    if (isFirebaseConfigured() && session) {
      return remoteConnections;
    }
    void socialTick;
    return getConnectionsForSession(mySocialIdentity);
  }, [ready, mySocialIdentity, socialTick, session, remoteConnections]);

  const mergedFriendships = useMemo(() => {
    const myHandle = normalizePublicHandle(mySocialIdentity.publicHandle);
    const seenHandles = new Set<string>();
    const liveList: Friendship[] = [];

    const toFriendship = (conn: StoredSocialConnection, status: 'accepted' | 'pending'): Friendship => {
      const iAmRequester =
        conn.requesterUserId === mySocialIdentity.userId ||
        normalizePublicHandle(conn.requesterHandle) === myHandle;
      const peerHandle = normalizePublicHandle(iAmRequester ? conn.addresseeHandle : conn.requesterHandle);
      const peerName = iAmRequester ? conn.addresseeName : conn.requesterName;
      const summary = getExplorerPublicSummary(peerHandle, dataset, session);
      return {
        id: conn.id,
        requesterId: conn.requesterUserId,
        addresseeId: conn.addresseeUserId ?? `explorer-${peerHandle}`,
        friendUsername: peerHandle,
        friendDisplayName: summary?.displayName || peerName,
        friendPersonality: summary?.personality ?? 'weekend_wanderer',
        status,
        statsSummary: summary
          ? summary.stats
          : {
              citiesVisited: 0,
              countriesVisited: 0,
              flightHours: 0,
              totalDistanceKm: 0,
              roadTripsCount: 0,
              newDestinationsThisYear: 0,
            },
      };
    };

    for (const conn of crossAccountConnections.accepted) {
      const f = toFriendship(conn, 'accepted');
      if (!seenHandles.has(f.friendUsername)) {
        seenHandles.add(f.friendUsername);
        liveList.push(f);
      }
    }
    for (const conn of crossAccountConnections.outgoing) {
      const f = toFriendship(conn, 'pending');
      if (!seenHandles.has(f.friendUsername)) {
        seenHandles.add(f.friendUsername);
        liveList.push(f);
      }
    }
    for (const conn of crossAccountConnections.incoming) {
      seenHandles.add(normalizePublicHandle(conn.requesterHandle));
    }

    for (const localFriend of friendships) {
      const handle = normalizePublicHandle(localFriend.friendUsername);
      if (!seenHandles.has(handle)) {
        seenHandles.add(handle);
        liveList.push(localFriend);
      }
    }

    return liveList;
  }, [crossAccountConnections, friendships, mySocialIdentity, dataset, session]);

  const addFriendInvite = useCallback(
    (usernameOrName: string) => {
      const clean = usernameOrName.trim();
      if (!clean) return;
      if (isFirebaseConfigured() && session) {
        void sendFriendInviteInFirestore({
          requesterUserId: session.userId,
          requesterHandle: mySocialIdentity.publicHandle,
          requesterName: session.travelerName || dataset.profile.displayName || 'Explorer',
          targetHandleOrName: clean,
        }).then(() => refreshRemoteConnections(session.userId));
        return;
      }
      sendCrossAccountInvite({
        requesterUserId: mySocialIdentity.userId,
        requesterHandle: mySocialIdentity.publicHandle,
        requesterName: session?.travelerName || dataset.profile.displayName || 'Explorer',
        targetHandleOrName: clean,
      });
      setSocialTick((t) => t + 1);
    },
    [mySocialIdentity, session, dataset.profile.displayName, refreshRemoteConnections]
  );

  const respondToFriendInvite = useCallback(
    (connectionId: string, decision: 'accepted' | 'declined') => {
      if (isFirebaseConfigured() && session) {
        void respondFriendInviteInFirestore(connectionId, decision).then(() =>
          refreshRemoteConnections(session.userId)
        );
        return;
      }
      respondCrossAccountInvite(connectionId, decision);
      setSocialTick((t) => t + 1);
    },
    [session, refreshRemoteConnections]
  );

  const createChallenge = useCallback(
    (title: string, metricType: TravelChallenge['metricType'], targetValue: number) => {
      const currentUserMetric =
        metricType === 'cities'
          ? lifetimeStatistics.citiesVisited
          : metricType === 'countries'
          ? lifetimeStatistics.countriesVisited
          : metricType === 'flight_hours'
          ? Math.round(lifetimeStatistics.flightHours)
          : metricType === 'road_km'
          ? Math.round(lifetimeStatistics.totalRoadDistanceKm)
          : Math.round(lifetimeStatistics.totalDistanceKm);

      const newChallenge: TravelChallenge = {
        id: `chl-${Date.now().toString(36)}`,
        creatorId: dataset.profile.userId,
        title,
        metricType,
        targetValue,
        startsAt: new Date().toISOString(),
        endsAt: new Date(Date.now() + 90 * 86_400_000).toISOString(),
        participants: [
          {
            userId: dataset.profile.userId,
            displayName: `${dataset.profile.displayName} (You)`,
            currentValue: currentUserMetric,
          },
          ...(friendships[0]
            ? [
                {
                  userId: friendships[0].addresseeId,
                  displayName: friendships[0].friendDisplayName,
                  currentValue: Math.round(currentUserMetric * 0.8),
                },
              ]
            : []),
        ],
      };
      setChallenges((prev) => [newChallenge, ...prev]);
    },
    [dataset.profile.userId, dataset.profile.displayName, lifetimeStatistics, friendships]
  );

  const exportAllDataJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        dataset,
        statistics: lifetimeStatistics,
        coverage: lifetimeCoverage,
        achievements,
      },
      null,
      2
    );
  }, [dataset, lifetimeStatistics, lifetimeCoverage, achievements]);

  const deleteAllUserData = useCallback(() => {
    if (session) {
      if (isFirebaseConfigured()) {
        void deleteUserAccountDataInFirestore(session.userId, session.publicHandle);
        const firebaseAuth = getFirebaseAuth();
        if (firebaseAuth) {
          void signOut(firebaseAuth);
        }
      }
      try {
        window.localStorage.removeItem(getAccountStorageKey(session.userId));
      } catch {
        // Ignore
      }
      removeLocalAccount(session.userId);
      const nextActive = logoutSingleAuthSession(session.userId);
      setActiveSessions(getActiveAuthSessions());
      if (nextActive && !isFirebaseConfigured()) {
        loadAccountIntoState(nextActive);
        setSelectedYear(null);
        return;
      }
      setSession(null);
    }
    const fresh = createEmptyDataset('Traveler');
    setDataset(fresh);
    setImportJobs([]);
    setSelectedYear(null);
    setHasVisitedBefore(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, [session, loadAccountIntoState]);

  const addTouristSpot = useCallback(
    (input: AddTouristSpotInput) => {
      setDataset((prev) => {
        let nextDests = prev.destinations;
        let resolvedDestId = input.destinationId;

        if (!resolvedDestId && input.cityId) {
          const res = ensureCityDestination(
            prev.destinations,
            prev.profile.userId,
            input.cityId,
            `${input.visitedAt}T12:00:00Z`
          );
          resolvedDestId = res.dest.id;
          nextDests = res.list;
        }

        const matchedDest = nextDests.find((d) => d.id === resolvedDestId);
        const existingInCity = (prev.touristSpots ?? []).filter(
          (s) => s.destinationId === resolvedDestId
        ).length;
        const angle = existingInCity * 1.4;
        const coords =
          input.coords ??
          (matchedDest
            ? {
                lat: matchedDest.coords.lat + 0.14 * Math.sin(angle + 0.5),
                lng: matchedDest.coords.lng + 0.16 * Math.cos(angle + 0.5),
              }
            : undefined);

        const spot: TouristSpot = {
          id: `spot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          userId: prev.profile.userId,
          tripId: input.tripId,
          destinationId: resolvedDestId ?? '',
          coords,
          name: input.name.trim(),
          category: input.category,
          visitedAt: input.visitedAt,
          rating: input.rating,
          reviewNote: input.reviewNote.trim(),
          momentType: input.momentType,
          photoDataUrls: input.photoDataUrls ?? [],
          dataSource: 'manual',
          verificationStatus: 'manual',
        };
        return {
          ...prev,
          profile: { ...prev.profile, isDemoActive: false },
          destinations: nextDests,
          touristSpots: [spot, ...(prev.touristSpots ?? [])],
        };
      });
    },
    [ensureCityDestination]
  );

  const updateTouristSpot = useCallback(
    (
      spotId: string,
      patch: Partial<Pick<TouristSpot, 'name' | 'category' | 'visitedAt' | 'rating' | 'reviewNote' | 'momentType' | 'tripId'>>
    ) => {
      setDataset((prev) => ({
        ...prev,
        touristSpots: (prev.touristSpots ?? []).map((s) =>
          s.id === spotId ? { ...s, ...patch } : s
        ),
      }));
    },
    []
  );

  const addPhotosToTouristSpot = useCallback((spotId: string, photoDataUrls: string[]) => {
    if (!photoDataUrls.length) return;
    setDataset((prev) => ({
      ...prev,
      touristSpots: (prev.touristSpots ?? []).map((s) =>
        s.id === spotId
          ? { ...s, photoDataUrls: [...s.photoDataUrls, ...photoDataUrls] }
          : s
      ),
    }));
  }, []);

  const removePhotoFromTouristSpot = useCallback((spotId: string, photoIdx: number) => {
    setDataset((prev) => ({
      ...prev,
      touristSpots: (prev.touristSpots ?? []).map((s) =>
        s.id === spotId
          ? { ...s, photoDataUrls: s.photoDataUrls.filter((_, idx) => idx !== photoIdx) }
          : s
      ),
    }));
  }, []);

  const deleteTouristSpot = useCallback((spotId: string) => {
    setDataset((prev) => ({
      ...prev,
      touristSpots: (prev.touristSpots ?? []).filter((s) => s.id !== spotId),
    }));
  }, []);

  const registerAccount = useCallback(
    async (input: RegisterAccountInput): Promise<AuthResult> => {
      const firebaseAuth = isFirebaseConfigured() ? getFirebaseAuth() : null;
      if (firebaseAuth) {
        const travelerError = validateTravelerName(input.travelerName);
        if (travelerError) return { ok: false, error: travelerError, field: 'travelerName' };

        const cleanHandle = normalizePublicHandle(input.publicHandle);
        const handleError = validatePublicHandle(cleanHandle);
        if (handleError) return { ok: false, error: handleError, field: 'publicHandle' };

        const emailError = validateEmail(input.email);
        if (emailError) return { ok: false, error: emailError, field: 'email' };

        const passwordError = validatePassword(input.password);
        if (passwordError) return { ok: false, error: passwordError, field: 'password' };

        const available = await isUsernameAvailableInFirestore(cleanHandle);
        if (available === false) {
          return {
            ok: false,
            error: `Username "@${cleanHandle}" is already taken. Please choose another.`,
            field: 'publicHandle',
          };
        }

        const cleanEmail = input.email.trim().toLowerCase();
        const cleanTraveler = input.travelerName.trim();

        try {
          const cred = await createUserWithEmailAndPassword(firebaseAuth, cleanEmail, input.password);
          await updateFirebaseAuthProfile(cred.user, { displayName: cleanTraveler });

          const freshDataset = createEmptyDataset(
            cleanTraveler,
            input.homeCityId,
            cleanEmail,
            input.authProvider ?? 'email',
            cleanHandle,
            cleanTraveler,
            cred.user.uid
          );
          freshDataset.profile.onboardingCompleted = true;

          const claimRes = await claimUsernameAndCreateUserDocs({
            uid: cred.user.uid,
            email: cleanEmail,
            travelerName: cleanTraveler,
            handle: cleanHandle,
            homeCityId: input.homeCityId,
            authProvider: input.authProvider ?? 'email',
            universe: {
              dataset: freshDataset,
              importJobs: [],
              friendships: [],
              challenges: DEMO_CHALLENGES,
              hasVisitedBefore: true,
            },
            explorerSummary: buildExplorerSummaryFromDataset(freshDataset),
          });
          if (!claimRes.ok) {
            return { ok: false, error: claimRes.error, field: 'publicHandle' };
          }

          const fbSession: AuthSession = {
            userId: cred.user.uid,
            email: cleanEmail,
            travelerName: cleanTraveler,
            publicHandle: cleanHandle,
            authProvider: input.authProvider ?? 'email',
            signedInAt: new Date().toISOString(),
          };
          saveAuthSession(fbSession);
          skipNextRemoteSyncRef.current = true;
          setSession(fbSession);
          setActiveSessions(getActiveAuthSessions());
          setDataset(freshDataset);
          setImportJobs([]);
          setFriendships([]);
          setChallenges(DEMO_CHALLENGES);
          setSelectedYear(null);
          setHasVisitedBefore(true);
          return { ok: true, session: fbSession };
        } catch (err) {
          const mapped = mapFirebaseAuthError(err);
          return { ok: false, error: mapped.error, field: mapped.field };
        }
      }

      const result = await registerLocalAccount({
        travelerName: input.travelerName,
        publicHandle: input.publicHandle,
        email: input.email,
        password: input.password,
        homeCityId: input.homeCityId,
        authProvider: input.authProvider ?? 'email',
      });

      if (!result.ok || !result.session) {
        return result;
      }

      const freshDataset = createEmptyDataset(
        result.session.travelerName,
        input.homeCityId,
        result.session.email,
        result.session.authProvider,
        result.session.publicHandle,
        result.session.travelerName,
        result.session.userId
      );

      const initialPayload: PersistedState = {
        dataset: freshDataset,
        importJobs: [],
        friendships: [],
        challenges: DEMO_CHALLENGES,
        hasVisitedBefore: true,
        isAuthenticated: true,
      };
      try {
        window.localStorage.setItem(
          getAccountStorageKey(result.session.userId),
          JSON.stringify(initialPayload)
        );
      } catch {
        // Ignore quota errors
      }

      setSession(result.session);
      setActiveSessions(getActiveAuthSessions());
      setDataset(freshDataset);
      setImportJobs([]);
      setFriendships([]);
      setChallenges(DEMO_CHALLENGES);
      setSelectedYear(null);
      setHasVisitedBefore(true);

      return result;
    },
    []
  );

  const loginAccount = useCallback(
    async (input: LoginAccountInput): Promise<AuthResult> => {
      const firebaseAuth = isFirebaseConfigured() ? getFirebaseAuth() : null;
      if (firebaseAuth) {
        const cleanId = input.identifier.trim().toLowerCase();
        if (!cleanId) {
          return { ok: false, error: 'Enter your email address or @username.', field: 'identifier' };
        }
        if (!input.password) {
          return { ok: false, error: 'Please enter your password.', field: 'password' };
        }

        let resolvedEmail = cleanId;
        if (!cleanId.includes('@') || cleanId.startsWith('@')) {
          const handleCandidate = normalizePublicHandle(cleanId);
          const localMatch = getStoredAccounts().find(
            (acc) => acc.publicHandle.toLowerCase() === handleCandidate
          );
          if (!localMatch) {
            return {
              ok: false,
              error: 'Please enter your email address to sign in on this device.',
              field: 'identifier',
            };
          }
          resolvedEmail = localMatch.email.toLowerCase();
        }

        try {
          const cred = await signInWithEmailAndPassword(firebaseAuth, resolvedEmail, input.password);
          const [userDoc, remoteUniverse] = await Promise.all([
            getFirebaseUserDoc(cred.user.uid),
            loadUserUniverseFromFirestore(cred.user.uid),
          ]);
          const travelerName =
            userDoc?.travelerName || cred.user.displayName || resolvedEmail.split('@')[0] || 'Explorer';
          const publicHandle =
            userDoc?.publicHandle ||
            normalizePublicHandle(
              remoteUniverse?.dataset?.socialProfile?.username || suggestHandleFromName(travelerName)
            );
          const fbSession: AuthSession = {
            userId: cred.user.uid,
            email: userDoc?.email || cred.user.email || resolvedEmail,
            travelerName,
            publicHandle,
            authProvider: userDoc?.authProvider ?? 'email',
            signedInAt: new Date().toISOString(),
          };
          saveAuthSession(fbSession);
          setSession(fbSession);
          setActiveSessions(getActiveAuthSessions());
          setSelectedYear(null);
          return { ok: true, session: fbSession };
        } catch (err) {
          const mapped = mapFirebaseAuthError(err);
          return { ok: false, error: mapped.error, field: mapped.field };
        }
      }

      const localResult = await authenticateLocalAccount(input.identifier, input.password);
      if (localResult.ok && localResult.session) {
        loadAccountIntoState(localResult.session);
        setActiveSessions(getActiveAuthSessions());
        setSelectedYear(null);
        return localResult;
      }

      return localResult;
    },
    [loadAccountIntoState]
  );

  const signInWithGooglePopup = useCallback(
    async (homeCityId?: string): Promise<AuthResult & { isNewAccount?: boolean }> => {
      const firebaseAuth = isFirebaseConfigured() ? getFirebaseAuth() : null;
      if (!firebaseAuth) {
        return { ok: false, error: 'Firebase is not configured.' };
      }

      try {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        const cred = await signInWithPopup(firebaseAuth, provider);
        const existingDoc = await getFirebaseUserDoc(cred.user.uid);
        const isNewAccount = !existingDoc;

        const email = (cred.user.email || '').toLowerCase();
        const travelerName =
          existingDoc?.travelerName || cred.user.displayName || email.split('@')[0] || 'Explorer';
        let publicHandle = existingDoc?.publicHandle || suggestHandleFromName(travelerName);

        if (isNewAccount) {
          const avail = await isUsernameAvailableInFirestore(publicHandle);
          if (avail === false) {
            publicHandle = `${publicHandle}.${cred.user.uid.slice(0, 4).toLowerCase()}`;
          }
          const freshDataset = createEmptyDataset(
            travelerName,
            homeCityId,
            email,
            'google',
            publicHandle,
            travelerName,
            cred.user.uid
          );
          freshDataset.profile.onboardingCompleted = true;
          await claimUsernameAndCreateUserDocs({
            uid: cred.user.uid,
            email,
            travelerName,
            handle: publicHandle,
            homeCityId,
            authProvider: 'google',
            universe: {
              dataset: freshDataset,
              importJobs: [],
              friendships: [],
              challenges: DEMO_CHALLENGES,
              hasVisitedBefore: true,
            },
            explorerSummary: buildExplorerSummaryFromDataset(freshDataset),
          });
        }

        const fbSession: AuthSession = {
          userId: cred.user.uid,
          email,
          travelerName,
          publicHandle,
          authProvider: 'google',
          signedInAt: new Date().toISOString(),
        };
        saveAuthSession(fbSession);
        setSession(fbSession);
        setActiveSessions(getActiveAuthSessions());
        setSelectedYear(null);
        setHasVisitedBefore(true);
        return { ok: true, session: fbSession, isNewAccount };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        return { ok: false, error: mapped.error };
      }
    },
    []
  );

  const oauthSignIn = useCallback(
    async (input: OAuthSignInInput): Promise<AuthResult & { isNewAccount?: boolean }> => {
      const result = await signInWithLocalOAuth(input);
      if (!result.ok || !result.session) {
        return result;
      }

      const nextSession = result.session;
      let loadedState: PersistedState | null = null;
      try {
        const raw = window.localStorage.getItem(getAccountStorageKey(nextSession.userId));
        if (raw) {
          loadedState = JSON.parse(raw) as PersistedState;
        }
      } catch {
        loadedState = null;
      }

      if (loadedState?.dataset?.profile && !result.isNewAccount) {
        loadAccountIntoState(nextSession);
      } else {
        const freshDataset = createEmptyDataset(
          nextSession.travelerName,
          input.homeCityId,
          nextSession.email,
          nextSession.authProvider,
          nextSession.publicHandle,
          nextSession.travelerName,
          nextSession.userId
        );
        const initialPayload: PersistedState = {
          dataset: freshDataset,
          importJobs: [],
          friendships: [],
          challenges: DEMO_CHALLENGES,
          hasVisitedBefore: true,
          isAuthenticated: true,
        };
        try {
          window.localStorage.setItem(
            getAccountStorageKey(nextSession.userId),
            JSON.stringify(initialPayload)
          );
        } catch {
          // Ignore quota errors
        }
        setSession(nextSession);
        setDataset(freshDataset);
        setImportJobs([]);
        setFriendships([]);
        setChallenges(DEMO_CHALLENGES);
      }

      setActiveSessions(getActiveAuthSessions());
      setSelectedYear(null);
      setHasVisitedBefore(true);
      return result;
    },
    [loadAccountIntoState]
  );

  const switchAccount = useCallback(
    (userId: string) => {
      const target = switchActiveAuthSession(userId);
      if (!target) return;
      loadAccountIntoState(target);
      setActiveSessions(getActiveAuthSessions());
      setSelectedYear(null);
      setHasVisitedBefore(true);
    },
    [loadAccountIntoState]
  );

  const logoutAccount = useCallback(
    async (targetUserId?: string) => {
      const removingId = targetUserId ?? session?.userId;
      const removingCurrent = !targetUserId || targetUserId === session?.userId;
      const nextActive = logoutSingleAuthSession(removingId);
      setActiveSessions(getActiveAuthSessions());

      if (!removingCurrent) {
        return;
      }

      if (nextActive) {
        loadAccountIntoState(nextActive);
        setSelectedYear(null);
        setHasVisitedBefore(true);
        return;
      }

      const firebaseAuth = isFirebaseConfigured() ? getFirebaseAuth() : null;
      if (firebaseAuth) {
        try {
          await signOut(firebaseAuth);
        } catch {
          // Ignore
        }
      }
      setSession(null);
      const demo = createDemoTravelDataset();
      demo.profile.onboardingCompleted = false;
      setDataset(demo);
      setImportJobs([]);
      setFriendships(DEMO_FRIENDSHIPS);
      setChallenges(DEMO_CHALLENGES);
      setSelectedYear(null);
      setHasVisitedBefore(false);
    },
    [session?.userId, loadAccountIntoState]
  );

  const checkHandleAvailability = useCallback((handle: string, excludeUserId?: string) => {
    return isHandleAvailable(handle, excludeUserId);
  }, []);

  const updateIdentity = useCallback(
    (patch: { travelerName: string; publicHandle: string }): { ok: boolean; error?: string } => {
      const travelerErr = validateTravelerName(patch.travelerName);
      if (travelerErr) return { ok: false, error: travelerErr };

      const cleanHandle = normalizePublicHandle(patch.publicHandle);
      const handleErr = validatePublicHandle(cleanHandle);
      if (handleErr) return { ok: false, error: handleErr };

      const cleanTraveler = patch.travelerName.trim();
      const targetUserId = session?.userId ?? dataset.profile.userId;
      const oldHandle = dataset.socialProfile.username;

      const syncRes = updateLocalAccountIdentity(targetUserId, {
        travelerName: cleanTraveler,
        publicHandle: cleanHandle,
      });
      if (!syncRes.ok) {
        return syncRes;
      }

      const nextDataset: TravelDataset = {
        ...dataset,
        profile: {
          ...dataset.profile,
          travelerName: cleanTraveler,
          displayName: cleanTraveler,
        },
        socialProfile: {
          ...dataset.socialProfile,
          username: cleanHandle,
          displayName: cleanTraveler,
        },
      };

      if (session && isFirebaseConfigured()) {
        void updateUsernameInFirestore({
          uid: session.userId,
          oldHandle,
          newHandle: cleanHandle,
          travelerName: cleanTraveler,
          explorerSummary: buildExplorerSummaryFromDataset(nextDataset),
        });
      }

      if (session) {
        setSession((prev) =>
          prev ? { ...prev, travelerName: cleanTraveler, publicHandle: cleanHandle } : prev
        );
        setActiveSessions(getActiveAuthSessions());
      }

      setDataset(nextDataset);

      return { ok: true };
    },
    [session, dataset]
  );

  const dismissUnlockBanner = useCallback(() => setRecentUnlockBanner(null), []);

  const value: NomadContextValue = {
    ready,
    session,
    activeSessions,
    isAuthenticated: Boolean(session),
    dataset,
    hasVisitedBefore,
    selectedYear,
    setSelectedYear,
    availableYears,
    statistics,
    lifetimeStatistics,
    coverage,
    highlights,
    personality,
    insights,
    achievements,
    levelInfo,
    recentUnlockBanner,
    dismissUnlockBanner,
    importJobs,
    friendships: mergedFriendships,
    incomingFriendRequests: crossAccountConnections.incoming,
    outgoingFriendRequests: crossAccountConnections.outgoing,
    challenges,
    registerAccount,
    loginAccount,
    oauthSignIn,
    signInWithGooglePopup,
    switchAccount,
    logoutAccount,
    checkHandleAvailability,
    updateIdentity,
    completeOnboarding,
    reopenOnboarding,
    loadDemoUniverse,
    startCustomUniverse,
    addManualCity,
    addJourney,
    deleteJourney,
    deleteTrip,
    updateTrip,
    mergeDestinations,
    addTouristSpot,
    updateTouristSpot,
    addPhotosToTouristSpot,
    removePhotoFromTouristSpot,
    deleteTouristSpot,
    importGoogleTimeline,
    importCsv,
    importPhotoExif,
    resolveImportConflict,
    updateProfile,
    updateSocialProfile,
    addFriendInvite,
    respondToFriendInvite,
    createChallenge,
    exportAllDataJson,
    deleteAllUserData,
  };

  return <NomadContext.Provider value={value}>{children}</NomadContext.Provider>;
}

export function useNomad(): NomadContextValue {
  const ctx = useContext(NomadContext);
  if (!ctx) {
    throw new Error('useNomad must be used inside NomadProvider');
  }
  return ctx;
}
