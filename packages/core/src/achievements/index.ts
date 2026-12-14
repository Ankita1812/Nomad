import type {
  Destination,
  Journey,
  TouristSpot,
  TravelAchievement,
  TravelCoverage,
  TravelStatistics,
} from '../types/index.js';

export interface AchievementDefinition {
  badgeCode: string;
  title: string;
  description: string;
  category: TravelAchievement['category'];
  target: number;
  unit: string;
  xpReward: number;
}

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    badgeCode: 'first_liftoff',
    title: 'First Liftoff',
    description: 'Log your first 5 cities and ignite your personal travel universe.',
    category: 'milestone',
    target: 5,
    unit: 'cities',
    xpReward: 150,
  },
  {
    badgeCode: 'border_hopper',
    title: 'Border Hopper',
    description: 'Cross into 5 different countries across your journeys.',
    category: 'geography',
    target: 5,
    unit: 'countries',
    xpReward: 250,
  },
  {
    badgeCode: 'sky_legend',
    title: 'Sky Legend',
    description: 'Spend 100 cumulative hours flying above the clouds.',
    category: 'air',
    target: 100,
    unit: 'flight hrs',
    xpReward: 600,
  },
  {
    badgeCode: 'globe_trotter',
    title: 'Globe Trotter',
    description: 'Explore 25 sovereign countries across the globe.',
    category: 'geography',
    target: 25,
    unit: 'countries',
    xpReward: 800,
  },
  {
    badgeCode: 'road_beast',
    title: 'Road Beast',
    description: 'Drive 10,000 kilometres on epic road trips and overland routes.',
    category: 'road',
    target: 10000,
    unit: 'road km',
    xpReward: 550,
  },
  {
    badgeCode: 'peak_hunter',
    title: 'Peak Hunter',
    description: 'Visit 10 mountain, alpine, or high-altitude destinations.',
    category: 'style',
    target: 10,
    unit: 'peaks',
    xpReward: 450,
  },
  {
    badgeCode: 'seven_continents_club',
    title: 'Seven Continents Club',
    description: 'Set foot on all 7 continents on Earth.',
    category: 'geography',
    target: 7,
    unit: 'continents',
    xpReward: 1500,
  },
  {
    badgeCode: 'hundred_cities_club',
    title: '100 Cities Club',
    description: 'Explore 100 distinct cities and towns worldwide.',
    category: 'milestone',
    target: 100,
    unit: 'cities',
    xpReward: 1200,
  },
  {
    badgeCode: 'midnight_explorer',
    title: 'Midnight Explorer',
    description: 'Complete 3 overnight red-eye flights or late-night departures.',
    category: 'air',
    target: 3,
    unit: 'red-eyes',
    xpReward: 300,
  },
  {
    badgeCode: 'sunrise_chaser',
    title: 'Sunrise Chaser',
    description: 'Catch 3 dawn flight arrivals or unforgettable sunrise spot moments.',
    category: 'style',
    target: 3,
    unit: 'sunrises',
    xpReward: 300,
  },
  {
    badgeCode: 'dawn_patrol',
    title: 'Dawn Patrol',
    description: 'Witness 10 sunrises across viewpoints, peaks, beaches, or flights.',
    category: 'style',
    target: 10,
    unit: 'sunrises',
    xpReward: 650,
  },
  {
    badgeCode: 'sunset_collector',
    title: 'Sunset Collector',
    description: 'Watch and log 5 golden-hour sunsets at scenic tourist spots.',
    category: 'style',
    target: 5,
    unit: 'sunsets',
    xpReward: 350,
  },
  {
    badgeCode: 'golden_horizon',
    title: 'Golden Horizon Master',
    description: 'Capture 15 breathtaking sunsets around the world.',
    category: 'style',
    target: 15,
    unit: 'sunsets',
    xpReward: 700,
  },
  {
    badgeCode: 'landmark_hunter',
    title: 'Landmark Hunter',
    description: 'Log 5 tourist spots with personal notes, reviews, or memories.',
    category: 'milestone',
    target: 5,
    unit: 'spots',
    xpReward: 250,
  },
  {
    badgeCode: 'memory_archivist',
    title: 'Memory Archivist',
    description: 'Save 10 travel memories with reviews or photo albums.',
    category: 'milestone',
    target: 10,
    unit: 'memories',
    xpReward: 450,
  },
  {
    badgeCode: 'island_hopper',
    title: 'Island Hopper',
    description: 'Explore 3 island destinations across oceans or seas.',
    category: 'geography',
    target: 3,
    unit: 'islands',
    xpReward: 350,
  },
  {
    badgeCode: 'capital_collector',
    title: 'Capital Collector',
    description: 'Set foot in 5 sovereign capital cities.',
    category: 'geography',
    target: 5,
    unit: 'capitals',
    xpReward: 400,
  },
  {
    badgeCode: 'coastal_seeker',
    title: 'Coastal Seeker',
    description: 'Log 3 beach or coastline spots across your journeys.',
    category: 'style',
    target: 3,
    unit: 'beaches',
    xpReward: 300,
  },
  {
    badgeCode: 'trail_blazer',
    title: 'Trail Blazer',
    description: 'Complete and log 3 treks, hikes, or alpine trail adventures.',
    category: 'style',
    target: 3,
    unit: 'treks',
    xpReward: 350,
  },
  {
    badgeCode: 'temple_pilgrim',
    title: 'Temple Pilgrim',
    description: 'Visit and journal 3 sacred temples, shrines, or sanctuaries.',
    category: 'style',
    target: 3,
    unit: 'temples',
    xpReward: 350,
  },
];

export interface ExplorerLevelInfo {
  level: number;
  rankTitle: string;
  xp: number;
  nextLevelXp: number;
  progressPercent: number;
}

const RANK_TITLES = [
  'Orbital Cadet',
  'Horizon Seeker',
  'Meridian Pathfinder',
  'Stratosphere Pilot',
  'Atlas Voyager',
  'Planetary Nomad',
  'Cosmic Cartographer',
];

export function computeExplorerLevel(xp: number): ExplorerLevelInfo {
  const thresholds = [0, 300, 750, 1400, 2300, 3500, 5000];
  let level = 1;
  for (let i = 0; i < thresholds.length; i++) {
    if (xp >= thresholds[i]) level = i + 1;
  }
  const currentMin = thresholds[level - 1] ?? 0;
  const nextLevelXp = thresholds[level] ?? currentMin + 2000;
  const span = Math.max(1, nextLevelXp - currentMin);
  const progressPercent = Math.min(100, Math.round(((xp - currentMin) / span) * 100));

  return {
    level,
    rankTitle: RANK_TITLES[level - 1] ?? 'Cosmic Cartographer',
    xp,
    nextLevelXp,
    progressPercent,
  };
}

export function evaluateAchievements(
  userId: string,
  stats: TravelStatistics,
  coverage: TravelCoverage,
  destinations: Destination[],
  journeys: Journey[],
  touristSpots: TouristSpot[] = []
): { achievements: TravelAchievement[]; levelInfo: ExplorerLevelInfo } {
  const normCat = (cat: string) => cat.trim().toLowerCase();
  const mountainCount =
    destinations.filter((d) =>
      d.terrainTags.some((t) => ['mountain', 'alpine', 'himalayan', 'fjord'].includes(t))
    ).length +
    touristSpots.filter((s) => {
      const c = normCat(s.category);
      return c.includes('mountain') || c.includes('trek') || c.includes('peak');
    }).length;
  const beachSpotCount = touristSpots.filter((s) => normCat(s.category).includes('beach')).length;
  const trekSpotCount = touristSpots.filter((s) => {
    const c = normCat(s.category);
    return c.includes('trek') || c.includes('trail');
  }).length;
  const templeSpotCount = touristSpots.filter((s) => {
    const c = normCat(s.category);
    return c.includes('temple') || c.includes('shrine') || c.includes('sacred');
  }).length;

  const redEyeCount =
    journeys.filter((j) => {
      if (j.flight?.isRedEye) return true;
      const hour = new Date(j.startedAt).getUTCHours();
      return j.journeyType === 'flight' && (hour >= 22 || hour <= 4);
    }).length + touristSpots.filter((s) => s.momentType === 'night').length;

  const flightSunriseCount = journeys.filter((j) => {
    if (j.flight?.isSunriseArrival) return true;
    if (!j.endedAt) return false;
    const hour = new Date(j.endedAt).getUTCHours();
    return hour >= 5 && hour <= 7;
  }).length;

  const spotSunriseCount = touristSpots.filter((s) => s.momentType === 'sunrise').length;
  const totalSunrises = flightSunriseCount + spotSunriseCount;
  const totalSunsets = touristSpots.filter((s) => s.momentType === 'sunset').length;
  const spotsWithMemories = touristSpots.filter(
    (s) => s.reviewNote.trim().length > 0 || s.photoDataUrls.length > 0
  ).length;

  const hasEstimates = stats.estimatedRecordCount > 0 || stats.hasEstimatedDurations;
  const qualifiedStatus: TravelAchievement['qualifiedStatus'] = hasEstimates
    ? 'includes_estimates'
    : 'verified_only';

  const progressMap: Record<string, number> = {
    first_liftoff: coverage.citiesVisited,
    border_hopper: coverage.countriesVisited,
    sky_legend: Math.round(stats.flightHours * 10) / 10,
    globe_trotter: coverage.countriesVisited,
    road_beast: Math.round(stats.totalRoadDistanceKm),
    peak_hunter: mountainCount,
    seven_continents_club: coverage.continentsExplored,
    hundred_cities_club: coverage.citiesVisited,
    midnight_explorer: redEyeCount,
    sunrise_chaser: totalSunrises,
    dawn_patrol: totalSunrises,
    sunset_collector: totalSunsets,
    golden_horizon: totalSunsets,
    landmark_hunter: touristSpots.length,
    memory_archivist: spotsWithMemories,
    island_hopper: stats.islandsVisited,
    capital_collector: stats.capitalCitiesVisited,
    coastal_seeker: beachSpotCount,
    trail_blazer: trekSpotCount,
    temple_pilgrim: templeSpotCount,
  };

  let totalXp = stats.citiesVisited * 25 + coverage.countriesVisited * 60;
  const latestActivityDate =
    journeys
      .map((j) => j.startedAt)
      .sort()
      .at(-1) ?? new Date().toISOString();

  const achievements: TravelAchievement[] = ACHIEVEMENT_DEFINITIONS.map((def) => {
    const current = progressMap[def.badgeCode] ?? 0;
    const unlocked = current >= def.target;
    if (unlocked) totalXp += def.xpReward;

    return {
      id: `ach-${def.badgeCode}`,
      userId,
      badgeCode: def.badgeCode,
      title: def.title,
      description: def.description,
      category: def.category,
      unlockedAt: unlocked ? latestActivityDate : undefined,
      progressCurrent: Math.min(current, def.target),
      progressTarget: def.target,
      unit: def.unit,
      qualifiedStatus,
      xpReward: def.xpReward,
    };
  });

  return {
    achievements,
    levelInfo: computeExplorerLevel(totalXp),
  };
}
