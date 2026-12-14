import {
  COUNTRY_BY_ISO2,
  TOTAL_SOVEREIGN_COUNTRIES,
  TOTAL_WORLD_LAND_AREA_KM2,
} from '../data/countries.js';
import type {
  Coordinates,
  Destination,
  Journey,
  TravelCoverage,
  UserProfile,
} from '../types/index.js';

export const EARTH_RADIUS_KM = 6371;
export const EARTH_CIRCUMFERENCE_KM = 40_075;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Computes great-circle distance in kilometres using the Haversine formula.
 */
export function haversineDistanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const dist = 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.round(dist * 10) / 10;
}

/**
 * Estimates flight block duration in minutes from great-circle distance.
 * Accounts for taxi/climb/descent overhead (~32 min) + ~830 km/h cruise.
 */
export function estimateFlightDurationMinutes(distanceKm: number): number {
  if (distanceKm <= 0) return 0;
  return Math.round(32 + (distanceKm / 830) * 60);
}

/**
 * Estimates driving duration in minutes from road distance (~72 km/h average).
 */
export function estimateRoadDurationMinutes(distanceKm: number): number {
  if (distanceKm <= 0) return 0;
  return Math.round((distanceKm / 72) * 60);
}

/**
 * Interpolates points along the shortest spherical great-circle path between two coordinates.
 */
export function interpolateGreatCircle(
  a: Coordinates,
  b: Coordinates,
  segments = 32
): Coordinates[] {
  const lat1 = toRad(a.lat);
  const lng1 = toRad(a.lng);
  const lat2 = toRad(b.lat);
  const lng2 = toRad(b.lng);

  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((lat2 - lat1) / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin((lng2 - lng1) / 2) ** 2
      )
    );

  if (d < 1e-6) return [a, b];

  const points: Coordinates[] = [];
  for (let i = 0; i <= segments; i++) {
    const f = i / segments;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x =
      A * Math.cos(lat1) * Math.cos(lng1) + B * Math.cos(lat2) * Math.cos(lng2);
    const y =
      A * Math.cos(lat1) * Math.sin(lng1) + B * Math.cos(lat2) * Math.sin(lng2);
    const z = A * Math.sin(lat1) + B * Math.sin(lat2);
    const lat = toDeg(Math.atan2(z, Math.sqrt(x * x + y * y)));
    const lng = toDeg(Math.atan2(y, x));
    points.push({ lat, lng });
  }
  return points;
}

/**
 * Computes approximate bounding geographic footprint area (km²) spanned by visited destinations.
 */
export function computeGeographicFootprintKm2(destinations: Destination[]): number {
  if (destinations.length < 2) return 0;
  let minLat = 90;
  let maxLat = -90;
  let minLng = 180;
  let maxLng = -180;

  for (const d of destinations) {
    if (d.coords.lat < minLat) minLat = d.coords.lat;
    if (d.coords.lat > maxLat) maxLat = d.coords.lat;
    if (d.coords.lng < minLng) minLng = d.coords.lng;
    if (d.coords.lng > maxLng) maxLng = d.coords.lng;
  }

  const latSpanKm = haversineDistanceKm(
    { lat: minLat, lng: (minLng + maxLng) / 2 },
    { lat: maxLat, lng: (minLng + maxLng) / 2 }
  );
  const midLat = (minLat + maxLat) / 2;
  const lngSpanKm = haversineDistanceKm(
    { lat: midLat, lng: minLng },
    { lat: midLat, lng: maxLng }
  );

  return Math.round(latSpanKm * lngSpanKm);
}

/**
 * Travel coverage engine:
 * Strictly separates sovereign country coverage from world land-area coverage.
 */
export function computeTravelCoverage(
  destinations: Destination[],
  journeys: Journey[] = []
): TravelCoverage {
  const uniqueCountries = new Set<string>();
  const uniqueCities = new Set<string>();
  const uniqueContinents = new Set<string>();

  for (const dest of destinations) {
    const iso = dest.countryIso2.toUpperCase();
    uniqueCountries.add(iso);
    uniqueCities.add(`${dest.name.toLowerCase()}::${iso}`);
    const country = COUNTRY_BY_ISO2.get(iso);
    if (country) {
      uniqueContinents.add(country.continent);
    }
  }

  let visitedLandAreaKm2 = 0;
  for (const iso of uniqueCountries) {
    const country = COUNTRY_BY_ISO2.get(iso);
    if (country) {
      visitedLandAreaKm2 += country.landAreaKm2;
    }
  }

  const countriesVisited = uniqueCountries.size;
  const countryCoveragePercent =
    Math.round((countriesVisited / TOTAL_SOVEREIGN_COUNTRIES) * 1000) / 10;
  const landAreaCoveragePercent =
    Math.round((visitedLandAreaKm2 / TOTAL_WORLD_LAND_AREA_KM2) * 1000) / 10;

  // Corridor footprint adjustment if journeys exist with few distinct cities
  const bboxFootprint = computeGeographicFootprintKm2(destinations);
  const corridorFootprint = journeys.reduce((acc, j) => acc + j.distanceKm * 25, 0);

  return {
    countriesVisited,
    totalCountries: TOTAL_SOVEREIGN_COUNTRIES,
    countryCoveragePercent,
    visitedLandAreaKm2: Math.round(visitedLandAreaKm2),
    totalWorldLandAreaKm2: TOTAL_WORLD_LAND_AREA_KM2,
    landAreaCoveragePercent,
    citiesVisited: uniqueCities.size,
    continentsExplored: uniqueContinents.size,
    totalContinents: 7,
    geographicFootprintKm2: Math.max(bboxFootprint, Math.round(corridorFootprint)),
  };
}

/**
 * Privacy helper: checks if a coordinate is within the user's protected home masking radius.
 */
export function isWithinHomeMask(
  coords: Coordinates,
  profile: Pick<UserProfile, 'homeCoords' | 'homeMaskRadiusKm'>
): boolean {
  if (!profile.homeCoords) return false;
  return haversineDistanceKm(coords, profile.homeCoords) <= profile.homeMaskRadiusKm;
}
