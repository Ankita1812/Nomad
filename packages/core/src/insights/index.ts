import type {
  Destination,
  TravelCoverage,
  TravelHighlights,
  TravelInsight,
  TravelPersonality,
  TravelPersonalityId,
  TravelStatistics,
  Trip,
} from '../types/index.js';

export const TRAVEL_PERSONALITIES: Record<TravelPersonalityId, TravelPersonality> = {
  global_explorer: {
    id: 'global_explorer',
    title: 'Global Explorer',
    tagline: 'Continents are your chapters.',
    description:
      'You cross oceans and hemispheres effortlessly, collecting diverse cultures across multiple continents.',
    dominantTrait: 'Multi-continental breadth',
    accentColor: '#00F0FF',
  },
  sky_nomad: {
    id: 'sky_nomad',
    title: 'Sky Nomad',
    tagline: 'At home at 35,000 feet.',
    description:
      'Airports feel like second living rooms. Long-haul arcs and high-altitude horizons define your travel rhythm.',
    dominantTrait: 'High flight hours & air distance',
    accentColor: '#3B82F6',
  },
  weekend_wanderer: {
    id: 'weekend_wanderer',
    title: 'Weekend Wanderer',
    tagline: 'Every Friday is a launchpad.',
    description:
      'You maximize every pocket of free time with crisp, high-frequency escapes close and far.',
    dominantTrait: 'Frequent short-burst escapes',
    accentColor: '#8B5CF6',
  },
  road_warrior: {
    id: 'road_warrior',
    title: 'Road Warrior',
    tagline: 'The open highway is your compass.',
    description:
      'You measure freedom in kilometres driven, scenic passes, and spontaneous roadside stops.',
    dominantTrait: 'Overland distance & road mastery',
    accentColor: '#10B981',
  },
  mountain_soul: {
    id: 'mountain_soul',
    title: 'Mountain Soul',
    tagline: 'Drawn to thin air and high ridges.',
    description:
      'Alpine valleys, Himalayan passes, and rugged peaks consistently pull your trajectory upward.',
    dominantTrait: 'High-altitude & alpine affinity',
    accentColor: '#38BDF8',
  },
  urban_explorer: {
    id: 'urban_explorer',
    title: 'Urban Explorer',
    tagline: 'Drawn to skylines, metro lines, and midnight streets.',
    description:
      'You thrive in the pulse of global capitals and iconic metropolises around the world.',
    dominantTrait: 'City & capital density',
    accentColor: '#A855F7',
  },
  hidden_gem_hunter: {
    id: 'hidden_gem_hunter',
    title: 'Hidden Gem Hunter',
    tagline: 'Beyond the obvious map pins.',
    description:
      'You seek out remote islands, quiet valleys, and lesser-trodden regions away from standard hubs.',
    dominantTrait: 'Off-beat & island discovery',
    accentColor: '#F59E0B',
  },
};

export function classifyTravelPersonality(
  stats: TravelStatistics,
  coverage: TravelCoverage,
  destinations: Destination[],
  trips: Trip[]
): TravelPersonality {
  if (stats.numberOfJourneys === 0 && destinations.length === 0) {
    return TRAVEL_PERSONALITIES.urban_explorer;
  }

  const mountainCount = destinations.filter((d) =>
    d.terrainTags.some((t) => ['mountain', 'alpine', 'himalayan', 'fjord'].includes(t))
  ).length;
  const urbanCount = destinations.filter((d) => d.terrainTags.includes('urban')).length;
  const offbeatCount = destinations.filter((d) =>
    d.terrainTags.some((t) => ['island', 'desert', 'arctic', 'volcanic', 'heritage'].includes(t))
  ).length;

  const scores: Record<TravelPersonalityId, number> = {
    global_explorer:
      coverage.continentsExplored * 18 + coverage.countriesVisited * 3,
    sky_nomad:
      stats.flightHours * 1.2 + stats.numberOfFlights * 4,
    road_warrior:
      stats.totalRoadDistanceKm / 120 + stats.numberOfRoadTrips * 10,
    weekend_wanderer:
      stats.weekendsTravelling * 6 +
      (stats.averageTripDurationDays > 0 && stats.averageTripDurationDays <= 4 ? 25 : 0),
    mountain_soul:
      mountainCount * 16,
    urban_explorer:
      urbanCount * 6 + stats.capitalCitiesVisited * 10,
    hidden_gem_hunter:
      offbeatCount * 14 + stats.islandsVisited * 12,
  };

  let bestId: TravelPersonalityId = 'global_explorer';
  let bestScore = -1;
  for (const [id, score] of Object.entries(scores) as Array<[TravelPersonalityId, number]>) {
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }

  // Ensure weekend wanderer only wins when user actually took short trips
  if (bestId === 'weekend_wanderer' && trips.length < 2) {
    return TRAVEL_PERSONALITIES.urban_explorer;
  }

  return TRAVEL_PERSONALITIES[bestId];
}

export function generateTravelInsights(
  stats: TravelStatistics,
  coverage: TravelCoverage,
  highlights: TravelHighlights
): TravelInsight[] {
  const insights: TravelInsight[] = [];

  if (stats.totalDistanceKm > 0) {
    const circ = stats.earthCircumferences;
    insights.push({
      id: 'fact-earth-circ',
      category: 'unexpected',
      title: 'Orbital Distance',
      factText: `You've travelled ${circ.toFixed(2)} times around Earth.`,
      metricDisplay: `${circ.toFixed(2)}× Earth`,
      metricValue: circ,
      isEstimated: stats.estimatedRecordCount > 0,
      sourceLabel: stats.estimatedRecordCount > 0 ? 'Includes route estimates' : 'Calculated from journeys',
    });
  }

  if (stats.flightHours > 0) {
    const daysInSky = Math.round((stats.flightHours / 24) * 10) / 10;
    insights.push({
      id: 'fact-sky-days',
      category: 'unexpected',
      title: 'Life Above the Clouds',
      factText: `You've spent ${daysInSky} ${daysInSky === 1 ? 'day' : 'days'} of your life in the sky (${stats.flightHours.toFixed(1)} flight hours).`,
      metricDisplay: `${daysInSky} days`,
      metricValue: daysInSky,
      isEstimated: stats.hasEstimatedDurations,
      sourceLabel: stats.hasEstimatedDurations
        ? 'Estimated from flight distances where block time omitted'
        : 'From recorded flight durations',
    });
  }

  if (highlights.highestNewDestinationsYear) {
    const { year, newCities } = highlights.highestNewDestinationsYear;
    insights.push({
      id: 'fact-peak-year-cities',
      category: 'unexpected',
      title: 'Breakout Exploration Year',
      factText: `You explored ${newCities} new ${newCities === 1 ? 'city' : 'cities'} in ${year} alone.`,
      metricDisplay: `${newCities} cities`,
      metricValue: newCities,
      isEstimated: false,
      sourceLabel: 'First-visit destination dates',
    });
  }

  if (stats.timeZonesCrossed > 1) {
    insights.push({
      id: 'fact-timezones',
      category: 'unexpected',
      title: 'Chrononaut Footprint',
      factText: `You've experienced ${stats.timeZonesCrossed} different time zones across ${coverage.continentsExplored} continents.`,
      metricDisplay: `${stats.timeZonesCrossed} zones`,
      metricValue: stats.timeZonesCrossed,
      isEstimated: false,
      sourceLabel: 'Destination time zone metadata',
    });
  }

  if (stats.totalRoadDistanceKm > 0) {
    const roadHours = stats.roadHours;
    insights.push({
      id: 'fact-road-hours',
      category: 'distance',
      title: 'Overland Endurance',
      factText: `You've covered ${Math.round(stats.totalRoadDistanceKm).toLocaleString()} km by road (~${roadHours.toFixed(1)} hours behind the wheel).`,
      metricDisplay: `${Math.round(stats.totalRoadDistanceKm).toLocaleString()} km`,
      metricValue: stats.totalRoadDistanceKm,
      isEstimated: stats.hasEstimatedDurations,
      sourceLabel: stats.hasEstimatedDurations ? 'Includes estimated drive times' : 'Recorded road journeys',
    });
  }

  if (coverage.countriesVisited > 0) {
    insights.push({
      id: 'fact-coverage-split',
      category: 'geography',
      title: 'Sovereign vs. Landmass Coverage',
      factText: `You've visited ${coverage.countriesVisited} of ${coverage.totalCountries} countries (${coverage.countryCoveragePercent}%), spanning ${coverage.landAreaCoveragePercent}% of Earth's habitable land area.`,
      metricDisplay: `${coverage.countryCoveragePercent}% / ${coverage.landAreaCoveragePercent}%`,
      metricValue: coverage.countryCoveragePercent,
      isEstimated: false,
      sourceLabel: 'Country count & landmass area baselines',
    });
  }

  if (highlights.farthestFromHome) {
    insights.push({
      id: 'fact-farthest',
      category: 'records',
      title: 'Maximum Horizon',
      factText: `Your farthest destination from home is ${highlights.farthestFromHome.name}, ${highlights.farthestFromHome.countryName} (${highlights.farthestFromHome.distanceKm.toLocaleString()} km away).`,
      metricDisplay: `${highlights.farthestFromHome.distanceKm.toLocaleString()} km`,
      metricValue: highlights.farthestFromHome.distanceKm,
      isEstimated: false,
      sourceLabel: 'Great-circle distance from home city',
    });
  }

  if (stats.totalNightsAway > 0) {
    insights.push({
      id: 'fact-nights-away',
      category: 'lifestyle',
      title: 'Nights Under Distant Skies',
      factText: `You've spent ${stats.totalNightsAway} nights away from home across ${stats.numberOfTrips} trips (averaging ${stats.averageTripDurationDays} days per trip).`,
      metricDisplay: `${stats.totalNightsAway} nights`,
      metricValue: stats.totalNightsAway,
      isEstimated: false,
      sourceLabel: 'Recorded trip start & end dates',
    });
  }

  return insights;
}
