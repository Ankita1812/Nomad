import { CITIES_REFERENCE, haversineDistanceKm, type Coordinates } from '@nomad/core';

export interface SpotSuggestion {
  name: string;
  coords?: Coordinates;
  source: 'maps';
  subtitle?: string;
}

const dynamicCityCoordsCache = new Map<string, Coordinates | null>();

function isNoisyBlockName(name: string): boolean {
  const clean = name.trim();
  if (clean.length <= 2) return true;
  if (/^[a-z]\s*[-–]?\s*block/i.test(clean)) return true;
  if (/block\s*[a-z0-9]+/i.test(clean) && clean.toLowerCase().includes('park')) return true;
  return false;
}

async function resolveDynamicCityCoords(
  cityName: string,
  fallbackCoords?: Coordinates,
  signal?: AbortSignal
): Promise<Coordinates | undefined> {
  const cleanCity = cityName.trim();
  if (!cleanCity) return fallbackCoords;

  // If city is a known reference city, its coords are already exact.
  const known = CITIES_REFERENCE.find(
    (c) => c.name.toLowerCase() === cleanCity.toLowerCase()
  );
  if (known) return known.coords;

  const cacheKey = cleanCity.toLowerCase();
  if (dynamicCityCoordsCache.has(cacheKey)) {
    return dynamicCityCoordsCache.get(cacheKey) ?? fallbackCoords;
  }

  try {
    const params = new URLSearchParams({ q: cleanCity, limit: '1' });
    const res = await fetch(`https://photon.komoot.io/api/?${params.toString()}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        features?: Array<{ geometry?: { coordinates?: [number, number] } }>;
      };
      const c = data.features?.[0]?.geometry?.coordinates;
      if (c && c.length === 2) {
        const resolved = { lat: c[1], lng: c[0] };
        dynamicCityCoordsCache.set(cacheKey, resolved);
        return resolved;
      }
    }
  } catch {
    // Fall back silently
  }

  dynamicCityCoordsCache.set(cacheKey, null);
  return fallbackCoords;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    city?: string;
    state?: string;
    country?: string;
    osm_key?: string;
    osm_value?: string;
  };
}

function mapFeaturesToSuggestions(
  features: PhotonFeature[],
  qLower: string,
  cityName: string,
  targetCoords?: Coordinates
): SpotSuggestion[] {
  const results: SpotSuggestion[] = [];
  for (const feat of features) {
    const props = feat.properties;
    const rawName = props?.name?.trim();
    if (!rawName || isNoisyBlockName(rawName)) continue;

    const coordsArr = feat.geometry?.coordinates;
    const coords =
      coordsArr && coordsArr.length === 2
        ? { lat: coordsArr[1], lng: coordsArr[0] }
        : undefined;

    if (targetCoords && coords && haversineDistanceKm(targetCoords, coords) > 150) {
      continue;
    }

    if (!rawName.toLowerCase().includes(qLower)) continue;

    const osmLabel = props?.osm_value
      ? props.osm_value.replace(/_/g, ' ')
      : undefined;
    const placeLabel = [props?.city, props?.state].filter(Boolean).join(', ') || cityName;
    const subtitle = [osmLabel, placeLabel].filter(Boolean).join(' · ');

    results.push({
      name: rawName,
      coords,
      source: 'maps',
      subtitle,
    });
  }
  return results;
}

export async function fetchMapSpotSuggestions(
  query: string,
  cityName: string,
  cityCoords?: Coordinates,
  signal?: AbortSignal
): Promise<SpotSuggestion[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return [];
  }

  const qLower = cleanQuery.toLowerCase();

  try {
    const resolvedCoords = await resolveDynamicCityCoords(cityName, cityCoords, signal);

    const params = new URLSearchParams({
      q: cleanQuery,
      limit: '25',
    });
    if (resolvedCoords) {
      params.set('lat', String(resolvedCoords.lat));
      params.set('lon', String(resolvedCoords.lng));
      params.set('location_bias_scale', '0.6');
    }

    const osmTags = [
      'tourism',
      'historic',
      'natural',
      'amenity:place_of_worship',
      'amenity:restaurant',
      'amenity:cafe',
      'leisure:park',
      'leisure:nature_reserve',
    ];
    const tagParams = osmTags.map((t) => `osm_tag=${encodeURIComponent(t)}`).join('&');
    const url = `https://photon.komoot.io/api/?${params.toString()}&${tagParams}`;

    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });

    let candidates: SpotSuggestion[] = [];
    if (res.ok) {
      const data = (await res.json()) as { features?: PhotonFeature[] };
      candidates = mapFeaturesToSuggestions(
        data.features ?? [],
        qLower,
        cityName,
        resolvedCoords
      );
    }

    // Fallback broader live map search (without osm_tag restriction) when results are sparse
    if (candidates.length < 3) {
      const fallbackParams = new URLSearchParams({
        q: cityName ? `${cleanQuery} ${cityName}` : cleanQuery,
        limit: '15',
      });
      if (resolvedCoords) {
        fallbackParams.set('lat', String(resolvedCoords.lat));
        fallbackParams.set('lon', String(resolvedCoords.lng));
      }
      const fallbackRes = await fetch(
        `https://photon.komoot.io/api/?${fallbackParams.toString()}`,
        {
          signal,
          headers: { Accept: 'application/json' },
        }
      );
      if (fallbackRes.ok) {
        const fbData = (await fallbackRes.json()) as { features?: PhotonFeature[] };
        candidates = [
          ...candidates,
          ...mapFeaturesToSuggestions(
            fbData.features ?? [],
            qLower,
            cityName,
            resolvedCoords
          ),
        ];
      }
    }

    const seen = new Set<string>();
    const unique = candidates.filter((c) => {
      const k = c.name.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    unique.sort((a, b) => {
      const aStarts = a.name.toLowerCase().startsWith(qLower) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(qLower) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return a.name.localeCompare(b.name);
    });

    return unique.slice(0, 8);
  } catch {
    return [];
  }
}

export function buildGoogleMapsSearchUrl(spotName: string, cityName?: string): string {
  const q = [spotName.trim(), cityName?.trim()].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
