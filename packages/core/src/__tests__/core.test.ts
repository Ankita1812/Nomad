import { describe, expect, it } from 'vitest';
import {
  CITIES_REFERENCE,
  TOURIST_SPOT_CATEGORIES,
  classifyTravelPersonality,
  computeTravelCoverage,
  computeTravelHighlights,
  computeTravelStatistics,
  createDemoTravelDataset,
  evaluateAchievements,
  filterDatasetByYear,
  generateTravelInsights,
  haversineDistanceKm,
  isWithinHomeMask,
  parseGoogleTimelineJson,
  parseTravelCsv,
} from '../index.js';

describe('@nomad/core domain engines', () => {
  it('computes accurate great-circle distance between London and New York', () => {
    const dist = haversineDistanceKm(
      { lat: 51.5072, lng: -0.1276 },
      { lat: 40.7128, lng: -74.006 }
    );
    expect(dist).toBeGreaterThan(5500);
    expect(dist).toBeLessThan(5650);
  });

  it('strictly separates country coverage % from land-area coverage %', () => {
    const dataset = createDemoTravelDataset();
    const coverage = computeTravelCoverage(dataset.destinations, dataset.journeys);
    expect(coverage.countriesVisited).toBe(15);
    expect(coverage.totalCountries).toBe(195);
    expect(coverage.countryCoveragePercent).not.toBe(coverage.landAreaCoveragePercent);
    expect(coverage.continentsExplored).toBe(6);
  });

  it('computes travel statistics, highlights, personality, insights, and achievements from demo data', () => {
    const dataset = createDemoTravelDataset();
    const stats = computeTravelStatistics(
      dataset.destinations,
      dataset.trips,
      dataset.journeys
    );
    expect(stats.totalAirDistanceKm).toBeGreaterThan(100_000);
    expect(stats.totalRoadDistanceKm).toBe(1748);
    expect(stats.earthCircumferences).toBeGreaterThan(2.5);

    const highlights = computeTravelHighlights(
      dataset.profile,
      dataset.destinations,
      dataset.trips,
      dataset.journeys
    );
    expect(highlights.farthestFromHome?.name).toBe('Queenstown');

    const coverage = computeTravelCoverage(dataset.destinations, dataset.journeys);
    const personality = classifyTravelPersonality(
      stats,
      coverage,
      dataset.destinations,
      dataset.trips
    );
    expect(personality.title).toBeTruthy();

    const insights = generateTravelInsights(stats, coverage, highlights);
    expect(insights.length).toBeGreaterThanOrEqual(5);

    const { achievements, levelInfo } = evaluateAchievements(
      dataset.profile.userId,
      stats,
      coverage,
      dataset.destinations,
      dataset.journeys,
      dataset.touristSpots ?? []
    );
    expect(achievements.find((a) => a.badgeCode === 'sky_legend')?.unlockedAt).toBeTruthy();
    expect(achievements.find((a) => a.badgeCode === 'sunset_collector')?.unlockedAt).toBeTruthy();
    expect(achievements.find((a) => a.badgeCode === 'sunrise_chaser')?.unlockedAt).toBeTruthy();
    expect(achievements.find((a) => a.badgeCode === 'landmark_hunter')?.unlockedAt).toBeTruthy();
    expect(levelInfo.level).toBeGreaterThanOrEqual(4);
  });

  it('filters dataset accurately by year', () => {
    const dataset = createDemoTravelDataset();
    const sliced2024 = filterDatasetByYear(
      dataset.destinations,
      dataset.trips,
      dataset.journeys,
      2024
    );
    expect(sliced2024.journeys.every((j) => j.startedAt.startsWith('2024'))).toBe(true);
    expect(sliced2024.journeys.length).toBeGreaterThan(0);
  });

  it('parses Google Maps Timeline JSON and skips duplicates on re-import', () => {
    const sampleTimeline = JSON.stringify({
      timelineObjects: [
        {
          activitySegment: {
            startLocation: { latitudeE7: 515072000, longitudeE7: -1276000 },
            endLocation: { latitudeE7: 488566000, longitudeE7: 23522000 },
            duration: {
              startTimestamp: '2025-08-01T08:00:00Z',
              endTimestamp: '2025-08-01T09:20:00Z',
            },
            activityType: 'FLYING',
          },
        },
      ],
    });

    const first = parseGoogleTimelineJson('u1', sampleTimeline);
    expect(first.journeys).toHaveLength(1);
    expect(first.journeys[0].journeyType).toBe('flight');

    const second = parseGoogleTimelineJson(
      'u1',
      sampleTimeline,
      first.destinations,
      first.journeys
    );
    expect(second.journeys).toHaveLength(0);
    expect(second.duplicatesSkipped).toBe(1);
  });

  it('parses CSV travel records and enforces home-location privacy mask', () => {
    const csv = [
      'type,origin,destination,date,distance_km,duration_minutes,trip_title',
      'flight,London,Tokyo,2025-04-10,9560,720,Spring Tokyo',
      'road,Tokyo,Kyoto,2025-04-14,450,320,Spring Tokyo',
    ].join('\n');

    const parsed = parseTravelCsv('u1', csv);
    expect(parsed.journeys).toHaveLength(2);
    expect(parsed.trips).toHaveLength(2);

    const masked = isWithinHomeMask(
      { lat: 51.52, lng: -0.1 },
      { homeCoords: { lat: 51.5072, lng: -0.1276 }, homeMaskRadiusKm: 25 }
    );
    expect(masked).toBe(true);
  });

  it('keeps CITIES_REFERENCE sorted alphabetically for Home Base & city pickers', () => {
    const names = CITIES_REFERENCE.map((c) => c.name);
    const sorted = [...names].sort((a, b) => a.localeCompare(b));
    expect(names).toEqual(sorted);
    expect(CITIES_REFERENCE.length).toBeGreaterThan(120);
  });

  it('includes Beaches, Treks, Mountains, and Temples in tourist spot categories', () => {
    const ids = TOURIST_SPOT_CATEGORIES.map((c) => c.id);
    expect(ids).toEqual(
      expect.arrayContaining(['beach', 'trek', 'mountain', 'temple'])
    );
  });
});
