import { z } from 'zod';

export const DataSourceSchema = z.enum([
  'google_timeline',
  'manual',
  'csv_import',
  'exif_photo',
  'demo',
]);
export type DataSource = z.infer<typeof DataSourceSchema>;

export const VerificationStatusSchema = z.enum([
  'verified',
  'imported',
  'manual',
  'estimated',
]);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

export const JourneyTypeSchema = z.enum(['flight', 'road', 'rail', 'sea', 'other']);
export type JourneyType = z.infer<typeof JourneyTypeSchema>;

export const VisibilitySchema = z.enum(['private', 'friends', 'public']);
export type Visibility = z.infer<typeof VisibilitySchema>;

export const CoordinatesSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type Coordinates = z.infer<typeof CoordinatesSchema>;

export type Continent =
  | 'Africa'
  | 'Antarctica'
  | 'Asia'
  | 'Europe'
  | 'North America'
  | 'Oceania'
  | 'South America';

export interface Country {
  iso2: string;
  iso3: string;
  name: string;
  continent: Continent;
  capitalCityName: string;
  landAreaKm2: number;
  centroid: Coordinates;
}

export interface City {
  id: string;
  countryIso2: string;
  name: string;
  stateProvince?: string;
  coords: Coordinates;
  timezone: string;
  utcOffsetHours: number;
  isCapital: boolean;
  isIsland: boolean;
  terrainTags: string[];
  iataCode?: string;
}

export interface User {
  id: string;
  email: string;
  authProvider: string;
  createdAt: string;
}

export type TravelPersonalityId =
  | 'global_explorer'
  | 'sky_nomad'
  | 'weekend_wanderer'
  | 'road_warrior'
  | 'mountain_soul'
  | 'urban_explorer'
  | 'hidden_gem_hunter';

export interface TravelPersonality {
  id: TravelPersonalityId;
  title: string;
  tagline: string;
  description: string;
  dominantTrait: string;
  accentColor: string;
}

export interface UserProfile {
  userId: string;
  travelerName?: string;
  displayName: string;
  email?: string;
  authProvider?: 'google' | 'apple' | 'email' | 'demo';
  avatarUrl?: string;
  homeCityId?: string;
  homeCityName?: string;
  homeCoords?: Coordinates;
  homeMaskRadiusKm: number;
  explorerLevel: number;
  explorerXp: number;
  travelPersonality: TravelPersonalityId;
  customTravelPersonality?: TravelPersonalityId;
  onboardingCompleted: boolean;
  isDemoActive: boolean;
}

export interface Destination {
  id: string;
  userId: string;
  cityId?: string;
  countryIso2: string;
  name: string;
  stateProvince?: string;
  coords: Coordinates;
  timezone: string;
  utcOffsetHours: number;
  isCapital: boolean;
  isIsland: boolean;
  terrainTags: string[];
  firstVisitedAt: string;
  lastVisitedAt: string;
  visitCount: number;
  dataSource: DataSource;
  dataConfidence: number;
  verificationStatus: VerificationStatus;
}

export interface Trip {
  id: string;
  userId: string;
  title: string;
  startDate: string;
  endDate: string;
  isInternational: boolean;
  notes?: string;
  privacyLevel: Visibility;
  dataSource: DataSource;
  verificationStatus: VerificationStatus;
}

export interface Flight {
  journeyId: string;
  airlineCode?: string;
  flightNumber?: string;
  originIata?: string;
  destIata?: string;
  aircraftType?: string;
  cabinClass?: string;
  isRedEye?: boolean;
  isSunriseArrival?: boolean;
}

export interface RoadTrip {
  journeyId: string;
  vehicleType?: string;
  polylineEncoded?: string;
  waypoints?: Coordinates[];
  scenicTags: string[];
  isDistanceEstimated: boolean;
}

export interface TravelStop {
  id: string;
  journeyId: string;
  destinationId: string;
  stopOrder: number;
  arrivedAt?: string;
  departedAt?: string;
  notes?: string;
}

export interface Journey {
  id: string;
  userId: string;
  tripId?: string;
  journeyType: JourneyType;
  originDestId: string;
  destDestId: string;
  startedAt: string;
  endedAt?: string;
  distanceKm: number;
  durationMinutes: number;
  isDurationEstimated: boolean;
  dataSource: DataSource;
  dataConfidence: number;
  verificationStatus: VerificationStatus;
  dedupHash?: string;
  flight?: Flight;
  roadTrip?: RoadTrip;
  stops?: TravelStop[];
}

export interface LocationRecord {
  id: string;
  userId: string;
  importJobId?: string;
  coords: Coordinates;
  recordedAt: string;
  accuracyMeters?: number;
  sourceType: DataSource;
  reconciledJourneyId?: string;
}

export interface TravelPhoto {
  id: string;
  userId: string;
  tripId?: string;
  destinationId?: string;
  storagePath: string;
  takenAt?: string;
  exifCoords?: Coordinates;
  caption?: string;
  consentGranted: boolean;
}

export type KnownTouristSpotCategory =
  | 'hotel'
  | 'beach'
  | 'trek'
  | 'mountain'
  | 'temple'
  | 'landmark'
  | 'viewpoint'
  | 'nature'
  | 'museum'
  | 'cultural'
  | 'food'
  | 'other';

export type TouristSpotCategory = KnownTouristSpotCategory | (string & {});

export const TOURIST_SPOT_CATEGORIES: Array<{ id: KnownTouristSpotCategory; label: string }> = [
  { id: 'hotel', label: 'Hotel / Stay' },
  { id: 'beach', label: 'Beach' },
  { id: 'trek', label: 'Trek / Trail' },
  { id: 'mountain', label: 'Mountain / Peak' },
  { id: 'temple', label: 'Temple / Sacred' },
  { id: 'landmark', label: 'Landmark' },
  { id: 'viewpoint', label: 'Viewpoint' },
  { id: 'nature', label: 'Nature' },
  { id: 'museum', label: 'Museum' },
  { id: 'cultural', label: 'Cultural' },
  { id: 'food', label: 'Food / Cafe' },
  { id: 'other', label: 'Other' },
];

export type MomentType = 'standard' | 'sunrise' | 'sunset' | 'night';

export interface TouristSpot {
  id: string;
  userId: string;
  tripId?: string;
  destinationId: string;
  coords?: Coordinates;
  name: string;
  category: TouristSpotCategory;
  visitedAt: string;
  rating?: number;
  reviewNote: string;
  momentType: MomentType;
  photoDataUrls: string[];
  dataSource: DataSource;
  verificationStatus: VerificationStatus;
}

export interface TravelAchievement {
  id: string;
  userId: string;
  badgeCode: string;
  title: string;
  description: string;
  category: 'air' | 'road' | 'geography' | 'style' | 'milestone';
  unlockedAt?: string;
  progressCurrent: number;
  progressTarget: number;
  unit: string;
  qualifiedStatus: 'verified_only' | 'includes_estimates';
  xpReward: number;
}

export interface TravelInsight {
  id: string;
  category: 'distance' | 'geography' | 'lifestyle' | 'records' | 'unexpected';
  title: string;
  factText: string;
  metricDisplay: string;
  metricValue?: number;
  isEstimated: boolean;
  sourceLabel: string;
}

export interface SocialProfile {
  userId: string;
  username: string;
  displayName: string;
  bio: string;
  visibility: Visibility;
  showCountries: boolean;
  showCities: boolean;
  showDistances: boolean;
  showWrapped: boolean;
  showExactRoutes: boolean;
}

export interface Friendship {
  id: string;
  requesterId: string;
  addresseeId: string;
  friendUsername: string;
  friendDisplayName: string;
  friendPersonality: TravelPersonalityId;
  status: 'pending' | 'accepted' | 'blocked';
  statsSummary?: {
    citiesVisited: number;
    countriesVisited: number;
    flightHours: number;
    totalDistanceKm: number;
    roadTripsCount: number;
    newDestinationsThisYear: number;
  };
}

export interface TravelChallenge {
  id: string;
  creatorId: string;
  title: string;
  metricType: 'cities' | 'countries' | 'distance_km' | 'flight_hours' | 'road_km';
  targetValue: number;
  startsAt: string;
  endsAt: string;
  participants: Array<{
    userId: string;
    displayName: string;
    currentValue: number;
  }>;
}

export interface ImportConflict {
  id: string;
  type: 'duplicate_journey' | 'overlapping_trip' | 'nearby_destination';
  summary: string;
  existingRecordId: string;
  incomingLabel: string;
  resolution?: 'skip' | 'merge' | 'keep_both';
}

export interface ImportJob {
  id: string;
  userId: string;
  sourceType: DataSource;
  status: 'queued' | 'processing' | 'needs_review' | 'completed' | 'failed';
  consentConfirmedAt: string;
  recordsParsed: number;
  duplicatesSkipped: number;
  conflicts: ImportConflict[];
  errorMessage?: string;
  createdAt: string;
  completedAt?: string;
}

export interface TravelCoverage {
  countriesVisited: number;
  totalCountries: number;
  countryCoveragePercent: number;
  visitedLandAreaKm2: number;
  totalWorldLandAreaKm2: number;
  landAreaCoveragePercent: number;
  citiesVisited: number;
  continentsExplored: number;
  totalContinents: number;
  geographicFootprintKm2: number;
}

export interface TravelStatistics {
  totalAirDistanceKm: number;
  totalRoadDistanceKm: number;
  totalOtherDistanceKm: number;
  totalDistanceKm: number;
  flightHours: number;
  roadHours: number;
  numberOfFlights: number;
  numberOfRoadTrips: number;
  numberOfTrips: number;
  numberOfJourneys: number;
  citiesVisited: number;
  countriesVisited: number;
  statesProvincesVisited: number;
  continentsExplored: number;
  timeZonesCrossed: number;
  capitalCitiesVisited: number;
  islandsVisited: number;
  totalDaysTravelling: number;
  totalNightsAway: number;
  averageTripDurationDays: number;
  weekendsTravelling: number;
  averageJourneyDistanceKm: number;
  earthCircumferences: number;
  hasEstimatedDurations: boolean;
  verifiedRecordCount: number;
  importedRecordCount: number;
  manualRecordCount: number;
  estimatedRecordCount: number;
}

export interface TravelHighlights {
  longestJourney?: { label: string; distanceKm: number; type: JourneyType };
  longestFlight?: { label: string; distanceKm: number; durationMinutes: number };
  mostVisitedCity?: { name: string; countryName: string; visitCount: number };
  farthestFromHome?: { name: string; countryName: string; distanceKm: number };
  mostAdventurousYear?: { year: number; distanceKm: number; newCities: number };
  favouriteTravelMonth?: { monthName: string; journeyCount: number };
  mostVisitedCountry?: { iso2: string; name: string; visitCount: number };
  firstFlight?: { label: string; date: string };
  firstInternationalTrip?: { title: string; date: string };
  highestNewDestinationsYear?: { year: number; newCities: number };
}

export interface TravelDataset {
  profile: UserProfile;
  socialProfile: SocialProfile;
  destinations: Destination[];
  trips: Trip[];
  journeys: Journey[];
  photos: TravelPhoto[];
  touristSpots?: TouristSpot[];
}
