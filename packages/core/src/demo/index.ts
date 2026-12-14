import { CITIES_REFERENCE } from '../data/cities.js';
import { haversineDistanceKm } from '../geo/index.js';
import type {
  Destination,
  Friendship,
  Journey,
  TouristSpot,
  TravelChallenge,
  TravelDataset,
  Trip,
} from '../types/index.js';

const DEMO_USER_ID = 'demo-user-nomad';

function cityToDestination(
  cityId: string,
  firstVisitedAt: string,
  lastVisitedAt: string,
  visitCount: number
): Destination {
  const c = CITIES_REFERENCE.find((item) => item.id === cityId);
  if (!c) {
    throw new Error(`Missing demo reference city: ${cityId}`);
  }
  return {
    id: `demo-dest-${c.id}`,
    userId: DEMO_USER_ID,
    cityId: c.id,
    countryIso2: c.countryIso2,
    name: c.name,
    stateProvince: c.stateProvince,
    coords: c.coords,
    timezone: c.timezone,
    utcOffsetHours: c.utcOffsetHours,
    isCapital: c.isCapital,
    isIsland: c.isIsland,
    terrainTags: c.terrainTags,
    firstVisitedAt,
    lastVisitedAt,
    visitCount,
    dataSource: 'demo',
    dataConfidence: 1.0,
    verificationStatus: 'verified',
  };
}

export function createDemoTravelDataset(): TravelDataset {
  const destinations: Destination[] = [
    cityToDestination('city-lon', '2022-01-10T09:00:00Z', '2026-11-01T18:00:00Z', 12),
    cityToDestination('city-par', '2022-04-14T10:30:00Z', '2025-10-12T15:00:00Z', 4),
    cityToDestination('city-zrh', '2022-07-08T08:00:00Z', '2024-08-20T12:00:00Z', 2),
    cityToDestination('city-zerm', '2022-07-10T11:00:00Z', '2022-07-13T09:00:00Z', 1),
    cityToDestination('city-chx', '2022-07-14T14:00:00Z', '2022-07-16T10:00:00Z', 1),
    cityToDestination('city-nyc', '2023-03-04T22:15:00Z', '2026-04-19T14:00:00Z', 3),
    cityToDestination('city-sfo', '2023-06-18T11:20:00Z', '2023-06-24T17:00:00Z', 1),
    cityToDestination('city-lax', '2023-06-25T16:40:00Z', '2023-06-28T11:00:00Z', 1),
    cityToDestination('city-rek', '2023-11-11T06:15:00Z', '2023-11-16T13:00:00Z', 1),
    cityToDestination('city-tyo', '2024-03-22T06:20:00Z', '2025-11-15T19:00:00Z', 2),
    cityToDestination('city-kix', '2024-03-27T10:00:00Z', '2024-04-01T14:00:00Z', 1),
    cityToDestination('city-dxb', '2024-10-03T23:30:00Z', '2025-02-11T04:00:00Z', 2),
    cityToDestination('city-del', '2024-10-05T05:45:00Z', '2024-10-14T20:00:00Z', 1),
    cityToDestination('city-jai', '2024-10-08T12:00:00Z', '2024-10-10T18:00:00Z', 1),
    cityToDestination('city-leh', '2024-10-11T08:30:00Z', '2024-10-13T16:00:00Z', 1),
    cityToDestination('city-lis', '2025-05-02T13:10:00Z', '2025-05-06T18:00:00Z', 1),
    cityToDestination('city-opo', '2025-05-04T10:00:00Z', '2025-05-05T19:00:00Z', 1),
    cityToDestination('city-sin', '2025-11-08T06:05:00Z', '2025-11-10T21:00:00Z', 1),
    cityToDestination('city-dps', '2025-11-11T12:30:00Z', '2025-11-14T16:00:00Z', 1),
    cityToDestination('city-cpt', '2026-01-16T06:30:00Z', '2026-01-24T17:00:00Z', 1),
    cityToDestination('city-lim', '2026-07-04T19:40:00Z', '2026-07-05T10:00:00Z', 1),
    cityToDestination('city-cuz', '2026-07-06T09:15:00Z', '2026-07-12T15:00:00Z', 1),
    cityToDestination('city-syd', '2026-09-18T06:40:00Z', '2026-09-25T16:00:00Z', 1),
    cityToDestination('city-zqn', '2026-09-26T14:20:00Z', '2026-09-30T11:00:00Z', 1),
  ];

  const destMap = new Map(destinations.map((d) => [d.id, d]));

  const trips: Trip[] = [
    { id: 'demo-trip-1', userId: DEMO_USER_ID, title: 'Paris Spring Escape', startDate: '2022-04-14', endDate: '2022-04-17', isInternational: true, notes: 'First Eurostar + Seine midnight walk.', privacyLevel: 'private', dataSource: 'demo', verificationStatus: 'verified' },
    { id: 'demo-trip-2', userId: DEMO_USER_ID, title: 'Alpine Overland Loop', startDate: '2022-07-08', endDate: '2022-07-17', isInternational: true, notes: 'Zurich to Zermatt & Chamonix glacier drive.', privacyLevel: 'private', dataSource: 'demo', verificationStatus: 'verified' },
    { id: 'demo-trip-3', userId: DEMO_USER_ID, title: 'Transatlantic NYC Sprint', startDate: '2023-03-04', endDate: '2023-03-09', isInternational: true, notes: 'Red-eye over the North Atlantic.', privacyLevel: 'private', dataSource: 'demo', verificationStatus: 'verified' },
    { id: 'demo-trip-4', userId: DEMO_USER_ID, title: 'Pacific Coast Highway', startDate: '2023-06-18', endDate: '2023-06-29', isInternational: true, notes: 'Big Sur coastal drive from SF to LA.', privacyLevel: 'private', dataSource: 'demo', verificationStatus: 'verified' },
    { id: 'demo-trip-5', userId: DEMO_USER_ID, title: 'Iceland Aurora Expedition', startDate: '2023-11-11', endDate: '2023-11-16', isInternational: true, notes: 'Ring Road waterfalls & solar storms.', privacyLevel: 'private', dataSource: 'demo', verificationStatus: 'verified' },
    { id: 'demo-trip-6', userId: DEMO_USER_ID, title: 'Sakura & Shinkansen Odyssey', startDate: '2024-03-22', endDate: '2024-04-02', isInternational: true, notes: 'Tokyo neon to Kyoto temples.', privacyLevel: 'private', dataSource: 'demo', verificationStatus: 'verified' },
    { id: 'demo-trip-7', userId: DEMO_USER_ID, title: 'Himalayan & Desert Crossing', startDate: '2024-10-03', endDate: '2024-10-15', isInternational: true, notes: 'Dubai stopover to Delhi, Jaipur & Leh.', privacyLevel: 'private', dataSource: 'demo', verificationStatus: 'verified' },
    { id: 'demo-trip-8', userId: DEMO_USER_ID, title: 'Atlantic Coast Portugal', startDate: '2025-05-02', endDate: '2025-05-07', isInternational: true, notes: 'Lisbon hills and Douro Valley drive.', privacyLevel: 'private', dataSource: 'demo', verificationStatus: 'verified' },
    { id: 'demo-trip-9', userId: DEMO_USER_ID, title: 'Archipelago & Equator Run', startDate: '2025-11-08', endDate: '2025-11-16', isInternational: true, notes: 'Singapore night skyline and Bali volcanoes.', privacyLevel: 'private', dataSource: 'demo', verificationStatus: 'verified' },
    { id: 'demo-trip-10', userId: DEMO_USER_ID, title: 'Cape Peninsula Summer', startDate: '2026-01-16', endDate: '2026-01-24', isInternational: true, notes: 'Table Mountain sunrise & Chapman Peak drive.', privacyLevel: 'private', dataSource: 'demo', verificationStatus: 'verified' },
    { id: 'demo-trip-11', userId: DEMO_USER_ID, title: 'Andean Sky Expedition', startDate: '2026-07-04', endDate: '2026-07-13', isInternational: true, notes: 'Lima coast to Cusco high-altitude trails.', privacyLevel: 'private', dataSource: 'demo', verificationStatus: 'verified' },
    { id: 'demo-trip-12', userId: DEMO_USER_ID, title: 'Southern Hemisphere Finale', startDate: '2026-09-18', endDate: '2026-10-01', isInternational: true, notes: 'Sydney Harbour to Queenstown Southern Alps.', privacyLevel: 'private', dataSource: 'demo', verificationStatus: 'verified' },
  ];

  const leg = (
    id: string,
    tripId: string,
    type: Journey['journeyType'],
    originCityId: string,
    destCityId: string,
    startedAt: string,
    endedAt: string,
    durationMinutes: number,
    options?: { roadKmOverride?: number; isRedEye?: boolean; isSunriseArrival?: boolean; flightNum?: string }
  ): Journey => {
    const o = destMap.get(`demo-dest-${originCityId}`)!;
    const d = destMap.get(`demo-dest-${destCityId}`)!;
    const dist = options?.roadKmOverride ?? haversineDistanceKm(o.coords, d.coords);

    return {
      id,
      userId: DEMO_USER_ID,
      tripId,
      journeyType: type,
      originDestId: o.id,
      destDestId: d.id,
      startedAt,
      endedAt,
      distanceKm: dist,
      durationMinutes,
      isDurationEstimated: false,
      dataSource: 'demo',
      dataConfidence: 1.0,
      verificationStatus: 'verified',
      flight:
        type === 'flight'
          ? {
              journeyId: id,
              flightNumber: options?.flightNum,
              originIata: o.name.slice(0, 3).toUpperCase(),
              destIata: d.name.slice(0, 3).toUpperCase(),
              isRedEye: options?.isRedEye,
              isSunriseArrival: options?.isSunriseArrival,
            }
          : undefined,
      roadTrip:
        type === 'road'
          ? {
              journeyId: id,
              vehicleType: 'SUV / Touring',
              scenicTags: ['coastal', 'alpine'],
              isDistanceEstimated: false,
            }
          : undefined,
    };
  };

  const journeys: Journey[] = [
    leg('demo-j-1', 'demo-trip-1', 'rail', 'city-lon', 'city-par', '2022-04-14T08:30:00Z', '2022-04-14T11:50:00Z', 140),
    leg('demo-j-2', 'demo-trip-2', 'flight', 'city-lon', 'city-zrh', '2022-07-08T07:10:00Z', '2022-07-08T09:50:00Z', 105, { flightNum: 'LX317' }),
    leg('demo-j-3', 'demo-trip-2', 'road', 'city-zrh', 'city-zerm', '2022-07-10T08:00:00Z', '2022-07-10T12:15:00Z', 255, { roadKmOverride: 245 }),
    leg('demo-j-4', 'demo-trip-2', 'road', 'city-zerm', 'city-chx', '2022-07-14T09:00:00Z', '2022-07-14T12:30:00Z', 210, { roadKmOverride: 168 }),
    leg('demo-j-5', 'demo-trip-2', 'flight', 'city-zrh', 'city-lon', '2022-07-17T16:30:00Z', '2022-07-17T18:15:00Z', 105, { flightNum: 'LX326' }),
    leg('demo-j-6', 'demo-trip-3', 'flight', 'city-lon', 'city-nyc', '2023-03-04T22:15:00Z', '2023-03-05T06:10:00Z', 475, { flightNum: 'BA177', isRedEye: true, isSunriseArrival: true }),
    leg('demo-j-7', 'demo-trip-3', 'flight', 'city-nyc', 'city-lon', '2023-03-08T23:05:00Z', '2023-03-09T10:55:00Z', 410, { flightNum: 'BA178', isRedEye: true }),
    leg('demo-j-8', 'demo-trip-4', 'flight', 'city-lon', 'city-sfo', '2023-06-18T10:30:00Z', '2023-06-18T13:30:00Z', 660, { flightNum: 'VS019' }),
    leg('demo-j-9', 'demo-trip-4', 'road', 'city-sfo', 'city-lax', '2023-06-25T08:00:00Z', '2023-06-25T17:40:00Z', 580, { roadKmOverride: 740 }),
    leg('demo-j-10', 'demo-trip-4', 'flight', 'city-lax', 'city-lon', '2023-06-28T21:15:00Z', '2023-06-29T15:30:00Z', 615, { flightNum: 'VS024' }),
    leg('demo-j-11', 'demo-trip-5', 'flight', 'city-lon', 'city-rek', '2023-11-11T06:15:00Z', '2023-11-11T09:30:00Z', 195, { flightNum: 'FI451', isSunriseArrival: false }),
    leg('demo-j-12', 'demo-trip-5', 'flight', 'city-rek', 'city-lon', '2023-11-16T13:00:00Z', '2023-11-16T16:15:00Z', 195, { flightNum: 'FI454' }),
    leg('demo-j-13', 'demo-trip-6', 'flight', 'city-lon', 'city-tyo', '2024-03-21T19:00:00Z', '2024-03-22T06:20:00Z', 820, { flightNum: 'JL044', isSunriseArrival: true }),
    leg('demo-j-14', 'demo-trip-6', 'rail', 'city-tyo', 'city-kix', '2024-03-27T09:00:00Z', '2024-03-27T11:15:00Z', 135),
    leg('demo-j-15', 'demo-trip-6', 'flight', 'city-tyo', 'city-lon', '2024-04-02T11:30:00Z', '2024-04-02T17:15:00Z', 855, { flightNum: 'JL043' }),
    leg('demo-j-16', 'demo-trip-7', 'flight', 'city-lon', 'city-dxb', '2024-10-03T22:20:00Z', '2024-10-04T06:20:00Z', 420, { flightNum: 'EK006', isRedEye: true, isSunriseArrival: true }),
    leg('demo-j-17', 'demo-trip-7', 'flight', 'city-dxb', 'city-del', '2024-10-05T03:50:00Z', '2024-10-05T07:10:00Z', 200, { flightNum: 'EK510' }),
    leg('demo-j-18', 'demo-trip-7', 'road', 'city-del', 'city-jai', '2024-10-08T07:00:00Z', '2024-10-08T12:15:00Z', 315, { roadKmOverride: 280 }),
    leg('demo-j-19', 'demo-trip-7', 'flight', 'city-del', 'city-leh', '2024-10-11T06:40:00Z', '2024-10-11T08:05:00Z', 85, { flightNum: 'UK601' }),
    leg('demo-j-20', 'demo-trip-7', 'flight', 'city-del', 'city-lon', '2024-10-15T14:00:00Z', '2024-10-15T19:00:00Z', 540, { flightNum: 'BA256' }),
    leg('demo-j-21', 'demo-trip-8', 'flight', 'city-lon', 'city-lis', '2025-05-02T10:15:00Z', '2025-05-02T13:05:00Z', 170, { flightNum: 'TP1353' }),
    leg('demo-j-22', 'demo-trip-8', 'road', 'city-lis', 'city-opo', '2025-05-04T08:30:00Z', '2025-05-04T12:10:00Z', 220, { roadKmOverride: 315 }),
    leg('demo-j-23', 'demo-trip-8', 'flight', 'city-opo', 'city-lon', '2025-05-07T16:45:00Z', '2025-05-07T19:05:00Z', 140, { flightNum: 'TP1336' }),
    leg('demo-j-24', 'demo-trip-9', 'flight', 'city-lon', 'city-sin', '2025-11-07T22:10:00Z', '2025-11-08T06:05:00Z', 785, { flightNum: 'SQ321', isRedEye: true, isSunriseArrival: true }),
    leg('demo-j-25', 'demo-trip-9', 'flight', 'city-sin', 'city-dps', '2025-11-11T09:50:00Z', '2025-11-11T12:30:00Z', 160, { flightNum: 'SQ938' }),
    leg('demo-j-26', 'demo-trip-9', 'flight', 'city-dps', 'city-tyo', '2025-11-14T23:50:00Z', '2025-11-15T07:50:00Z', 420, { flightNum: 'GA874', isRedEye: true }),
    leg('demo-j-27', 'demo-trip-9', 'flight', 'city-tyo', 'city-lon', '2025-11-16T11:20:00Z', '2025-11-16T17:10:00Z', 830, { flightNum: 'NH211' }),
    leg('demo-j-28', 'demo-trip-10', 'flight', 'city-lon', 'city-cpt', '2026-01-15T21:15:00Z', '2026-01-16T06:30:00Z', 695, { flightNum: 'BA059', isRedEye: true, isSunriseArrival: true }),
    leg('demo-j-29', 'demo-trip-10', 'flight', 'city-cpt', 'city-lon', '2026-01-24T19:40:00Z', '2026-01-25T05:30:00Z', 710, { flightNum: 'BA058', isRedEye: true, isSunriseArrival: true }),
    leg('demo-j-30', 'demo-trip-11', 'flight', 'city-lon', 'city-lim', '2026-07-04T08:00:00Z', '2026-07-04T19:40:00Z', 760, { flightNum: 'BA223' }),
    leg('demo-j-31', 'demo-trip-11', 'flight', 'city-lim', 'city-cuz', '2026-07-06T07:50:00Z', '2026-07-06T09:15:00Z', 85, { flightNum: 'LA2023' }),
    leg('demo-j-32', 'demo-trip-11', 'flight', 'city-lim', 'city-lon', '2026-07-13T21:00:00Z', '2026-07-14T14:20:00Z', 740, { flightNum: 'BA224' }),
    leg('demo-j-33', 'demo-trip-12', 'flight', 'city-lon', 'city-syd', '2026-09-17T21:30:00Z', '2026-09-18T06:40:00Z', 1290, { flightNum: 'QF002', isRedEye: true, isSunriseArrival: true }),
    leg('demo-j-34', 'demo-trip-12', 'flight', 'city-syd', 'city-zqn', '2026-09-26T10:15:00Z', '2026-09-26T15:20:00Z', 185, { flightNum: 'NZ832' }),
    leg('demo-j-35', 'demo-trip-12', 'flight', 'city-zqn', 'city-lon', '2026-09-30T14:00:00Z', '2026-10-01T14:30:00Z', 1410, { flightNum: 'NZ002' }),
  ];

  const spotCoords = (destId: string, latOff = 0.08, lngOff = 0.08) => {
    const d = destMap.get(destId);
    return d ? { lat: d.coords.lat + latOff, lng: d.coords.lng + lngOff } : undefined;
  };

  const touristSpots: TouristSpot[] = [
    {
      id: 'demo-spot-1',
      userId: DEMO_USER_ID,
      tripId: 'demo-trip-2',
      destinationId: 'demo-dest-city-zerm',
      coords: spotCoords('demo-dest-city-zerm', 0.12, 0.15),
      name: 'Gornergrat Ridge Overlook',
      category: 'mountain',
      visitedAt: '2022-07-11',
      rating: 5,
      reviewNote: 'Watched first light hit the Matterhorn peak in total alpine silence.',
      momentType: 'sunrise',
      photoDataUrls: [],
      dataSource: 'demo',
      verificationStatus: 'verified',
    },
    {
      id: 'demo-spot-2',
      userId: DEMO_USER_ID,
      tripId: 'demo-trip-4',
      destinationId: 'demo-dest-city-sfo',
      coords: spotCoords('demo-dest-city-sfo', 0.16, -0.1),
      name: 'Marin Headlands — Golden Gate',
      category: 'viewpoint',
      visitedAt: '2023-06-21',
      rating: 5,
      reviewNote: 'Golden hour fog rolling beneath the suspension cables.',
      momentType: 'sunset',
      photoDataUrls: [],
      dataSource: 'demo',
      verificationStatus: 'verified',
    },
    {
      id: 'demo-spot-3',
      userId: DEMO_USER_ID,
      tripId: 'demo-trip-6',
      destinationId: 'demo-dest-city-kix',
      coords: spotCoords('demo-dest-city-kix', -0.09, 0.14),
      name: 'Fushimi Inari Taisha Summit',
      category: 'temple',
      visitedAt: '2024-03-28',
      rating: 5,
      reviewNote: 'Climbed before 6am to walk through thousands of vermilion torii gates alone.',
      momentType: 'sunrise',
      photoDataUrls: [],
      dataSource: 'demo',
      verificationStatus: 'verified',
    },
    {
      id: 'demo-spot-4',
      userId: DEMO_USER_ID,
      tripId: 'demo-trip-7',
      destinationId: 'demo-dest-city-leh',
      coords: spotCoords('demo-dest-city-leh', 0.14, 0.12),
      name: 'Shanti Stupa Horizon',
      category: 'landmark',
      visitedAt: '2024-10-12',
      rating: 5,
      reviewNote: 'Thin crisp Himalayan air as the valley turned copper and violet at dusk.',
      momentType: 'sunset',
      photoDataUrls: [],
      dataSource: 'demo',
      verificationStatus: 'verified',
    },
    {
      id: 'demo-spot-5',
      userId: DEMO_USER_ID,
      tripId: 'demo-trip-9',
      destinationId: 'demo-dest-city-dps',
      coords: spotCoords('demo-dest-city-dps', -0.15, -0.1),
      name: 'Uluwatu Cliffside Temple',
      category: 'beach',
      visitedAt: '2025-11-12',
      rating: 5,
      reviewNote: 'Indian Ocean waves crashing 70m below during an unreal fiery sunset.',
      momentType: 'sunset',
      photoDataUrls: [],
      dataSource: 'demo',
      verificationStatus: 'verified',
    },
    {
      id: 'demo-spot-6',
      userId: DEMO_USER_ID,
      tripId: 'demo-trip-10',
      destinationId: 'demo-dest-city-cpt',
      coords: spotCoords('demo-dest-city-cpt', 0.1, -0.12),
      name: 'Lion’s Head Summit',
      category: 'trek',
      visitedAt: '2026-01-19',
      rating: 5,
      reviewNote: 'Watched the sun sink into the Atlantic with Table Mountain glowing pink.',
      momentType: 'sunset',
      photoDataUrls: [],
      dataSource: 'demo',
      verificationStatus: 'verified',
    },
    {
      id: 'demo-spot-7',
      userId: DEMO_USER_ID,
      tripId: 'demo-trip-8',
      destinationId: 'demo-dest-city-lis',
      coords: spotCoords('demo-dest-city-lis', 0.11, 0.14),
      name: 'Miradouro de Santa Luzia',
      category: 'viewpoint',
      visitedAt: '2025-05-03',
      rating: 4,
      reviewNote: 'Warm tiled terrace overlooking terracotta rooftops and the Tagus River.',
      momentType: 'sunset',
      photoDataUrls: [],
      dataSource: 'demo',
      verificationStatus: 'verified',
    },
  ];

  return {
    profile: {
      userId: DEMO_USER_ID,
      travelerName: 'NOMAD Explorer',
      displayName: 'NOMAD Explorer',
      homeCityId: 'demo-dest-city-lon',
      homeCityName: 'London',
      homeCoords: { lat: 51.5072, lng: -0.1276 },
      homeMaskRadiusKm: 25,
      explorerLevel: 5,
      explorerXp: 2740,
      travelPersonality: 'global_explorer',
      onboardingCompleted: true,
      isDemoActive: true,
    },
    socialProfile: {
      userId: DEMO_USER_ID,
      username: 'explorer',
      displayName: 'NOMAD Explorer',
      bio: 'Sample exploration profile showcasing multi-continent journeys.',
      visibility: 'private',
      showCountries: true,
      showCities: true,
      showDistances: true,
      showWrapped: true,
      showExactRoutes: false,
    },
    destinations,
    trips,
    journeys,
    photos: [],
    touristSpots,
  };
}

export const DEMO_FRIENDSHIPS: Friendship[] = [];

export const DEMO_CHALLENGES: TravelChallenge[] = [];
