import { CITIES_REFERENCE, findNearestCity } from '../data/cities.js';
import {
  estimateFlightDurationMinutes,
  estimateRoadDurationMinutes,
  haversineDistanceKm,
} from '../geo/index.js';
import type {
  DataSource,
  Destination,
  ImportConflict,
  Journey,
  JourneyType,
  Trip,
} from '../types/index.js';

export interface ParsedImportResult {
  destinations: Destination[];
  journeys: Journey[];
  trips: Trip[];
  duplicatesSkipped: number;
  conflicts: ImportConflict[];
  recordsParsed: number;
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function buildJourneyDedupHash(
  journeyType: JourneyType,
  originName: string,
  destName: string,
  startedAtIso: string
): string {
  const day = startedAtIso.slice(0, 10);
  return `${journeyType}|${originName.trim().toLowerCase()}|${destName.trim().toLowerCase()}|${day}`;
}

function parseLatLngE7(latE7?: number, lngE7?: number): { lat: number; lng: number } | null {
  if (typeof latE7 !== 'number' || typeof lngE7 !== 'number') return null;
  return { lat: latE7 / 1e7, lng: lngE7 / 1e7 };
}

function parseGeoUri(geoStr?: string): { lat: number; lng: number } | null {
  if (!geoStr) return null;
  const cleaned = geoStr.replace(/^geo:/i, '').replace(/°/g, '');
  const parts = cleaned.split(',').map((s) => parseFloat(s.trim()));
  if (parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return { lat: parts[0], lng: parts[1] };
  }
  return null;
}

function normalizeGoogleActivityType(raw?: string): JourneyType {
  const u = (raw ?? '').toUpperCase();
  if (u.includes('FLY') || u.includes('AIR')) return 'flight';
  if (u.includes('TRAIN') || u.includes('RAIL') || u.includes('SUBWAY')) return 'rail';
  if (u.includes('FERRY') || u.includes('BOAT')) return 'sea';
  return 'road';
}

/**
 * Parses Google Maps Timeline JSON exports (supports both legacy Takeout `timelineObjects`
 * and newer on-device `semanticSegments` schemas).
 */
export function parseGoogleTimelineJson(
  userId: string,
  rawJsonText: string,
  existingDestinations: Destination[] = [],
  existingJourneys: Journey[] = []
): ParsedImportResult {
  const parsed = JSON.parse(rawJsonText) as Record<string, unknown>;
  const incomingDests: Destination[] = [];
  const incomingJourneys: Journey[] = [];
  const conflicts: ImportConflict[] = [];
  let duplicatesSkipped = 0;
  let recordsParsed = 0;

  const existingHashes = new Set(
    existingJourneys
      .map((j) => j.dedupHash)
      .filter((h): h is string => Boolean(h))
  );

  const destByKey = new Map<string, Destination>();
  for (const d of existingDestinations) {
    destByKey.set(`${d.name.toLowerCase()}::${d.countryIso2}`, d);
  }

  const ensureDestination = (
    lat: number,
    lng: number,
    visitedAt: string,
    fallbackName?: string
  ): Destination => {
    const nearest = findNearestCity(lat, lng, 70);
    const name = nearest?.city.name ?? fallbackName ?? `Waypoint (${lat.toFixed(2)}, ${lng.toFixed(2)})`;
    const countryIso2 = nearest?.city.countryIso2 ?? 'US';
    const key = `${name.toLowerCase()}::${countryIso2}`;
    const existing = destByKey.get(key);
    if (existing) {
      return existing;
    }

    const created: Destination = {
      id: makeId('dest'),
      userId,
      cityId: nearest?.city.id,
      countryIso2,
      name,
      stateProvince: nearest?.city.stateProvince,
      coords: nearest?.city.coords ?? { lat, lng },
      timezone: nearest?.city.timezone ?? 'UTC',
      utcOffsetHours: nearest?.city.utcOffsetHours ?? Math.round(lng / 15),
      isCapital: nearest?.city.isCapital ?? false,
      isIsland: nearest?.city.isIsland ?? false,
      terrainTags: nearest?.city.terrainTags ?? [],
      firstVisitedAt: visitedAt,
      lastVisitedAt: visitedAt,
      visitCount: 1,
      dataSource: 'google_timeline',
      dataConfidence: nearest ? 0.92 : 0.72,
      verificationStatus: 'imported',
    };
    destByKey.set(key, created);
    incomingDests.push(created);
    return created;
  };

  const addSegment = (
    startCoords: { lat: number; lng: number },
    endCoords: { lat: number; lng: number },
    startedAt: string,
    endedAt: string | undefined,
    journeyType: JourneyType,
    explicitDistanceKm?: number
  ) => {
    recordsParsed += 1;
    const origin = ensureDestination(startCoords.lat, startCoords.lng, startedAt);
    const dest = ensureDestination(endCoords.lat, endCoords.lng, endedAt ?? startedAt);
    if (origin.id === dest.id) return;

    const dedupHash = buildJourneyDedupHash(journeyType, origin.name, dest.name, startedAt);
    if (existingHashes.has(dedupHash)) {
      duplicatesSkipped += 1;
      return;
    }

    const sameDayReverse = existingJourneys.find(
      (j) =>
        j.startedAt.slice(0, 10) === startedAt.slice(0, 10) &&
        j.originDestId === origin.id &&
        j.destDestId === dest.id
    );
    if (sameDayReverse) {
      conflicts.push({
        id: makeId('conf'),
        type: 'duplicate_journey',
        summary: `Possible duplicate ${journeyType} from ${origin.name} to ${dest.name} on ${startedAt.slice(0, 10)}`,
        existingRecordId: sameDayReverse.id,
        incomingLabel: `${origin.name} → ${dest.name} (${startedAt.slice(0, 10)})`,
      });
    }

    const distanceKm =
      explicitDistanceKm && explicitDistanceKm > 0
        ? Math.round(explicitDistanceKm * 10) / 10
        : haversineDistanceKm(origin.coords, dest.coords);

    let durationMinutes = 0;
    let isDurationEstimated = false;
    if (endedAt) {
      const diff = (new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 60000;
      if (diff > 5 && diff < 20000) {
        durationMinutes = Math.round(diff);
      }
    }
    if (durationMinutes <= 0) {
      isDurationEstimated = true;
      durationMinutes =
        journeyType === 'flight'
          ? estimateFlightDurationMinutes(distanceKm)
          : estimateRoadDurationMinutes(distanceKm);
    }

    existingHashes.add(dedupHash);
    incomingJourneys.push({
      id: makeId('jrn'),
      userId,
      journeyType,
      originDestId: origin.id,
      destDestId: dest.id,
      startedAt,
      endedAt,
      distanceKm,
      durationMinutes,
      isDurationEstimated,
      dataSource: 'google_timeline',
      dataConfidence: 0.9,
      verificationStatus: 'imported',
      dedupHash,
    });
  };

  // Format 1: Legacy Google Takeout timelineObjects
  if (Array.isArray(parsed.timelineObjects)) {
    for (const item of parsed.timelineObjects as Array<Record<string, unknown>>) {
      const seg = item.activitySegment as Record<string, unknown> | undefined;
      if (seg) {
        const startLoc = seg.startLocation as { latitudeE7?: number; longitudeE7?: number } | undefined;
        const endLoc = seg.endLocation as { latitudeE7?: number; longitudeE7?: number } | undefined;
        const dur = seg.duration as { startTimestamp?: string; endTimestamp?: string } | undefined;
        const startCoords = parseLatLngE7(startLoc?.latitudeE7, startLoc?.longitudeE7);
        const endCoords = parseLatLngE7(endLoc?.latitudeE7, endLoc?.longitudeE7);
        if (startCoords && endCoords && dur?.startTimestamp) {
          const distKm = typeof seg.distance === 'number' ? seg.distance / 1000 : undefined;
          addSegment(
            startCoords,
            endCoords,
            dur.startTimestamp,
            dur.endTimestamp,
            normalizeGoogleActivityType(seg.activityType as string | undefined),
            distKm
          );
        }
      }
      const visit = item.placeVisit as Record<string, unknown> | undefined;
      if (visit) {
        const loc = visit.location as { latitudeE7?: number; longitudeE7?: number; name?: string } | undefined;
        const dur = visit.duration as { startTimestamp?: string } | undefined;
        const coords = parseLatLngE7(loc?.latitudeE7, loc?.longitudeE7);
        if (coords && dur?.startTimestamp) {
          recordsParsed += 1;
          ensureDestination(coords.lat, coords.lng, dur.startTimestamp, loc?.name);
        }
      }
    }
  }

  // Format 2: Modern on-device semanticSegments
  if (Array.isArray(parsed.semanticSegments)) {
    for (const seg of parsed.semanticSegments as Array<Record<string, unknown>>) {
      const startTime = seg.startTime as string | undefined;
      const endTime = seg.endTime as string | undefined;
      const activity = seg.activity as Record<string, unknown> | undefined;
      if (activity && startTime) {
        const startGeo = (activity.start as { latLng?: string } | undefined)?.latLng;
        const endGeo = (activity.end as { latLng?: string } | undefined)?.latLng;
        const startCoords = parseGeoUri(startGeo);
        const endCoords = parseGeoUri(endGeo);
        const topCandidate = activity.topCandidate as { type?: string } | undefined;
        const distMeters = activity.distanceMeters as number | undefined;
        if (startCoords && endCoords) {
          addSegment(
            startCoords,
            endCoords,
            startTime,
            endTime,
            normalizeGoogleActivityType(topCandidate?.type),
            typeof distMeters === 'number' ? distMeters / 1000 : undefined
          );
        }
      }
      const visit = seg.visit as Record<string, unknown> | undefined;
      if (visit && startTime) {
        const top = visit.topCandidate as Record<string, unknown> | undefined;
        const placeLoc = top?.placeLocation as { latLng?: string } | undefined;
        const coords = parseGeoUri(placeLoc?.latLng);
        if (coords) {
          recordsParsed += 1;
          ensureDestination(coords.lat, coords.lng, startTime);
        }
      }
    }
  }

  return {
    destinations: incomingDests,
    journeys: incomingJourneys,
    trips: [],
    duplicatesSkipped,
    conflicts,
    recordsParsed,
  };
}

/**
 * Parses CSV travel records:
 * Header: type,origin,destination,date,distance_km,duration_minutes,trip_title
 */
export function parseTravelCsv(
  userId: string,
  csvText: string,
  existingDestinations: Destination[] = [],
  existingJourneys: Journey[] = [],
  source: DataSource = 'csv_import'
): ParsedImportResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const incomingDests: Destination[] = [];
  const incomingJourneys: Journey[] = [];
  const incomingTrips: Trip[] = [];
  const conflicts: ImportConflict[] = [];
  let duplicatesSkipped = 0;
  let recordsParsed = 0;

  const existingHashes = new Set(
    existingJourneys
      .map((j) => j.dedupHash)
      .filter((h): h is string => Boolean(h))
  );

  const destMap = new Map<string, Destination>();
  for (const d of existingDestinations) {
    destMap.set(d.name.toLowerCase(), d);
  }

  const resolveCityByNameOrIata = (query: string, dateIso: string): Destination | null => {
    const q = query.trim().toLowerCase();
    const existing = destMap.get(q);
    if (existing) return existing;

    const match = CITIES_REFERENCE.find(
      (c) => c.name.toLowerCase() === q || (c.iataCode && c.iataCode.toLowerCase() === q)
    );
    if (!match) return null;

    const created: Destination = {
      id: makeId('dest'),
      userId,
      cityId: match.id,
      countryIso2: match.countryIso2,
      name: match.name,
      stateProvince: match.stateProvince,
      coords: match.coords,
      timezone: match.timezone,
      utcOffsetHours: match.utcOffsetHours,
      isCapital: match.isCapital,
      isIsland: match.isIsland,
      terrainTags: match.terrainTags,
      firstVisitedAt: dateIso,
      lastVisitedAt: dateIso,
      visitCount: 1,
      dataSource: source,
      dataConfidence: 0.9,
      verificationStatus: 'imported',
    };
    destMap.set(match.name.toLowerCase(), created);
    incomingDests.push(created);
    return created;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (i === 0 && line.toLowerCase().startsWith('type,')) continue;
    const cols = line.split(',').map((c) => c.trim());
    if (cols.length < 4) continue;

    recordsParsed += 1;
    const rawType = cols[0].toLowerCase();
    const journeyType: JourneyType =
      rawType === 'flight' || rawType === 'road' || rawType === 'rail' || rawType === 'sea'
        ? rawType
        : 'other';

    const dateIso = cols[3].includes('T') ? cols[3] : `${cols[3]}T09:00:00Z`;
    const origin = resolveCityByNameOrIata(cols[1], dateIso);
    const dest = resolveCityByNameOrIata(cols[2], dateIso);
    if (!origin || !dest) continue;

    const dedupHash = buildJourneyDedupHash(journeyType, origin.name, dest.name, dateIso);
    if (existingHashes.has(dedupHash)) {
      duplicatesSkipped += 1;
      continue;
    }
    existingHashes.add(dedupHash);

    const parsedDist = parseFloat(cols[4] ?? '');
    const distanceKm =
      !Number.isNaN(parsedDist) && parsedDist > 0
        ? parsedDist
        : haversineDistanceKm(origin.coords, dest.coords);

    const parsedDur = parseInt(cols[5] ?? '', 10);
    const isDurationEstimated = Number.isNaN(parsedDur) || parsedDur <= 0;
    const durationMinutes = !isDurationEstimated
      ? parsedDur
      : journeyType === 'flight'
      ? estimateFlightDurationMinutes(distanceKm)
      : estimateRoadDurationMinutes(distanceKm);

    let tripId: string | undefined;
    if (cols[6]) {
      const trip: Trip = {
        id: makeId('trip'),
        userId,
        title: cols[6],
        startDate: dateIso.slice(0, 10),
        endDate: dateIso.slice(0, 10),
        isInternational: origin.countryIso2 !== dest.countryIso2,
        privacyLevel: 'private',
        dataSource: source,
        verificationStatus: 'imported',
      };
      incomingTrips.push(trip);
      tripId = trip.id;
    }

    incomingJourneys.push({
      id: makeId('jrn'),
      userId,
      tripId,
      journeyType,
      originDestId: origin.id,
      destDestId: dest.id,
      startedAt: dateIso,
      distanceKm,
      durationMinutes,
      isDurationEstimated,
      dataSource: source,
      dataConfidence: 0.9,
      verificationStatus: isDurationEstimated ? 'estimated' : 'imported',
      dedupHash,
    });
  }

  return {
    destinations: incomingDests,
    journeys: incomingJourneys,
    trips: incomingTrips,
    duplicatesSkipped,
    conflicts,
    recordsParsed,
  };
}
