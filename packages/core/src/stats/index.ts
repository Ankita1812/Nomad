import { COUNTRY_BY_ISO2 } from '../data/countries.js';
import { EARTH_CIRCUMFERENCE_KM, haversineDistanceKm } from '../geo/index.js';
import type {
  Destination,
  Journey,
  TravelHighlights,
  TravelStatistics,
  Trip,
  UserProfile,
} from '../types/index.js';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function countWeekendDays(startIso: string, endIso: string): number {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  let weekendPairs = 0;
  const cur = new Date(start);
  let hasSatOrSun = false;
  while (cur <= end) {
    const day = cur.getUTCDay();
    if (day === 0 || day === 6) {
      hasSatOrSun = true;
      if (day === 0) {
        weekendPairs += 1;
        hasSatOrSun = false;
      }
    }
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  if (hasSatOrSun) weekendPairs += 1;
  return weekendPairs;
}

function tripDaysInclusive(startIso: string, endIso: string): number {
  const s = new Date(startIso).getTime();
  const e = new Date(endIso).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 1;
  return Math.max(1, Math.round((e - s) / 86_400_000) + 1);
}

export function filterDatasetByYear(
  destinations: Destination[],
  trips: Trip[],
  journeys: Journey[],
  year?: number | null
): { destinations: Destination[]; trips: Trip[]; journeys: Journey[] } {
  if (!year) {
    return { destinations, trips, journeys };
  }
  const filteredJourneys = journeys.filter(
    (j) => new Date(j.startedAt).getUTCFullYear() === year
  );
  const filteredTrips = trips.filter(
    (t) =>
      new Date(t.startDate).getUTCFullYear() === year ||
      new Date(t.endDate).getUTCFullYear() === year
  );

  const referencedDestIds = new Set<string>();
  for (const j of filteredJourneys) {
    referencedDestIds.add(j.originDestId);
    referencedDestIds.add(j.destDestId);
  }

  const filteredDestinations = destinations.filter(
    (d) =>
      referencedDestIds.has(d.id) ||
      new Date(d.firstVisitedAt).getUTCFullYear() === year ||
      new Date(d.lastVisitedAt).getUTCFullYear() === year
  );

  return {
    destinations: filteredDestinations,
    trips: filteredTrips,
    journeys: filteredJourneys,
  };
}

export function computeTravelStatistics(
  destinations: Destination[],
  trips: Trip[],
  journeys: Journey[]
): TravelStatistics {
  let totalAirDistanceKm = 0;
  let totalRoadDistanceKm = 0;
  let totalOtherDistanceKm = 0;
  let flightMinutes = 0;
  let roadMinutes = 0;
  let numberOfFlights = 0;
  let numberOfRoadTrips = 0;
  let hasEstimatedDurations = false;

  let verifiedRecordCount = 0;
  let importedRecordCount = 0;
  let manualRecordCount = 0;
  let estimatedRecordCount = 0;

  const tallyProvenance = (status: string) => {
    if (status === 'verified') verifiedRecordCount += 1;
    else if (status === 'imported') importedRecordCount += 1;
    else if (status === 'manual') manualRecordCount += 1;
    else estimatedRecordCount += 1;
  };

  for (const j of journeys) {
    tallyProvenance(j.verificationStatus);
    if (j.isDurationEstimated) hasEstimatedDurations = true;

    if (j.journeyType === 'flight') {
      totalAirDistanceKm += j.distanceKm;
      flightMinutes += j.durationMinutes;
      numberOfFlights += 1;
    } else if (j.journeyType === 'road') {
      totalRoadDistanceKm += j.distanceKm;
      roadMinutes += j.durationMinutes;
      numberOfRoadTrips += 1;
    } else {
      totalOtherDistanceKm += j.distanceKm;
    }
  }

  for (const d of destinations) {
    tallyProvenance(d.verificationStatus);
  }

  const totalDistanceKm =
    Math.round((totalAirDistanceKm + totalRoadDistanceKm + totalOtherDistanceKm) * 10) / 10;

  const uniqueCountries = new Set<string>();
  const uniqueCities = new Set<string>();
  const uniqueStates = new Set<string>();
  const uniqueContinents = new Set<string>();
  const uniqueTimezones = new Set<number>();
  let capitalCitiesVisited = 0;
  let islandsVisited = 0;

  for (const d of destinations) {
    const iso = d.countryIso2.toUpperCase();
    uniqueCountries.add(iso);
    const cityKey = `${d.name.toLowerCase()}::${iso}`;
    if (!uniqueCities.has(cityKey)) {
      uniqueCities.add(cityKey);
      if (d.isCapital) capitalCitiesVisited += 1;
      if (d.isIsland) islandsVisited += 1;
    }
    if (d.stateProvince) {
      uniqueStates.add(`${d.stateProvince.toLowerCase()}::${iso}`);
    }
    const country = COUNTRY_BY_ISO2.get(iso);
    if (country) uniqueContinents.add(country.continent);
    uniqueTimezones.add(d.utcOffsetHours);
  }

  let totalDaysTravelling = 0;
  let totalNightsAway = 0;
  let weekendsTravelling = 0;

  for (const t of trips) {
    const days = tripDaysInclusive(t.startDate, t.endDate);
    totalDaysTravelling += days;
    totalNightsAway += Math.max(0, days - 1);
    weekendsTravelling += countWeekendDays(t.startDate, t.endDate);
  }

  const numberOfTrips = trips.length;
  const numberOfJourneys = journeys.length;

  return {
    totalAirDistanceKm: Math.round(totalAirDistanceKm * 10) / 10,
    totalRoadDistanceKm: Math.round(totalRoadDistanceKm * 10) / 10,
    totalOtherDistanceKm: Math.round(totalOtherDistanceKm * 10) / 10,
    totalDistanceKm,
    flightHours: Math.round((flightMinutes / 60) * 10) / 10,
    roadHours: Math.round((roadMinutes / 60) * 10) / 10,
    numberOfFlights,
    numberOfRoadTrips,
    numberOfTrips,
    numberOfJourneys,
    citiesVisited: uniqueCities.size,
    countriesVisited: uniqueCountries.size,
    statesProvincesVisited: uniqueStates.size,
    continentsExplored: uniqueContinents.size,
    timeZonesCrossed: uniqueTimezones.size,
    capitalCitiesVisited,
    islandsVisited,
    totalDaysTravelling,
    totalNightsAway,
    averageTripDurationDays:
      numberOfTrips > 0 ? Math.round((totalDaysTravelling / numberOfTrips) * 10) / 10 : 0,
    weekendsTravelling,
    averageJourneyDistanceKm:
      numberOfJourneys > 0 ? Math.round((totalDistanceKm / numberOfJourneys) * 10) / 10 : 0,
    earthCircumferences: Math.round((totalDistanceKm / EARTH_CIRCUMFERENCE_KM) * 100) / 100,
    hasEstimatedDurations,
    verifiedRecordCount,
    importedRecordCount,
    manualRecordCount,
    estimatedRecordCount,
  };
}

export function computeTravelHighlights(
  profile: Pick<UserProfile, 'homeCoords' | 'homeCityId'>,
  destinations: Destination[],
  trips: Trip[],
  journeys: Journey[]
): TravelHighlights {
  const destMap = new Map(destinations.map((d) => [d.id, d]));

  const journeyLabel = (j: Journey) => {
    const o = destMap.get(j.originDestId)?.name ?? 'Origin';
    const d = destMap.get(j.destDestId)?.name ?? 'Destination';
    return `${o} → ${d}`;
  };

  // Longest journey & longest flight
  let longestJourney: TravelHighlights['longestJourney'];
  let longestFlight: TravelHighlights['longestFlight'];
  let firstFlight: TravelHighlights['firstFlight'];

  const sortedJourneys = [...journeys].sort(
    (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
  );

  for (const j of sortedJourneys) {
    if (!longestJourney || j.distanceKm > longestJourney.distanceKm) {
      longestJourney = {
        label: journeyLabel(j),
        distanceKm: Math.round(j.distanceKm),
        type: j.journeyType,
      };
    }
    if (j.journeyType === 'flight') {
      if (!firstFlight) {
        firstFlight = {
          label: journeyLabel(j),
          date: j.startedAt.slice(0, 10),
        };
      }
      if (!longestFlight || j.distanceKm > longestFlight.distanceKm) {
        longestFlight = {
          label: journeyLabel(j),
          distanceKm: Math.round(j.distanceKm),
          durationMinutes: j.durationMinutes,
        };
      }
    }
  }

  // Most visited city & country
  let mostVisitedCity: TravelHighlights['mostVisitedCity'];
  const countryVisitMap = new Map<string, number>();

  for (const d of destinations) {
    const countryName = COUNTRY_BY_ISO2.get(d.countryIso2)?.name ?? d.countryIso2;
    countryVisitMap.set(
      d.countryIso2,
      (countryVisitMap.get(d.countryIso2) ?? 0) + d.visitCount
    );
    if (d.id !== profile.homeCityId && (!mostVisitedCity || d.visitCount > mostVisitedCity.visitCount)) {
      mostVisitedCity = {
        name: d.name,
        countryName,
        visitCount: d.visitCount,
      };
    }
  }

  let mostVisitedCountry: TravelHighlights['mostVisitedCountry'];
  for (const [iso2, count] of countryVisitMap.entries()) {
    if (!mostVisitedCountry || count > mostVisitedCountry.visitCount) {
      mostVisitedCountry = {
        iso2,
        name: COUNTRY_BY_ISO2.get(iso2)?.name ?? iso2,
        visitCount: count,
      };
    }
  }

  // Farthest destination from home
  let farthestFromHome: TravelHighlights['farthestFromHome'];
  if (profile.homeCoords) {
    for (const d of destinations) {
      const dist = haversineDistanceKm(profile.homeCoords, d.coords);
      if (!farthestFromHome || dist > farthestFromHome.distanceKm) {
        farthestFromHome = {
          name: d.name,
          countryName: COUNTRY_BY_ISO2.get(d.countryIso2)?.name ?? d.countryIso2,
          distanceKm: Math.round(dist),
        };
      }
    }
  }

  // Year & month aggregations
  const yearStats = new Map<number, { distanceKm: number; cities: Set<string> }>();
  const monthCounts = new Map<number, number>();
  const firstYearByCity = new Map<string, number>();

  for (const d of destinations) {
    const y = new Date(d.firstVisitedAt).getUTCFullYear();
    const key = `${d.name.toLowerCase()}::${d.countryIso2}`;
    if (!firstYearByCity.has(key) || y < firstYearByCity.get(key)!) {
      firstYearByCity.set(key, y);
    }
  }

  for (const j of journeys) {
    const dt = new Date(j.startedAt);
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth();
    const entry = yearStats.get(y) ?? { distanceKm: 0, cities: new Set<string>() };
    entry.distanceKm += j.distanceKm;
    const dest = destMap.get(j.destDestId);
    if (dest) entry.cities.add(`${dest.name.toLowerCase()}::${dest.countryIso2}`);
    yearStats.set(y, entry);
    monthCounts.set(m, (monthCounts.get(m) ?? 0) + 1);
  }

  let mostAdventurousYear: TravelHighlights['mostAdventurousYear'];
  for (const [year, info] of yearStats.entries()) {
    if (!mostAdventurousYear || info.distanceKm > mostAdventurousYear.distanceKm) {
      mostAdventurousYear = {
        year,
        distanceKm: Math.round(info.distanceKm),
        newCities: info.cities.size,
      };
    }
  }

  const newCitiesPerYear = new Map<number, number>();
  for (const y of firstYearByCity.values()) {
    newCitiesPerYear.set(y, (newCitiesPerYear.get(y) ?? 0) + 1);
  }
  let highestNewDestinationsYear: TravelHighlights['highestNewDestinationsYear'];
  for (const [year, count] of newCitiesPerYear.entries()) {
    if (!highestNewDestinationsYear || count > highestNewDestinationsYear.newCities) {
      highestNewDestinationsYear = { year, newCities: count };
    }
  }

  let favouriteTravelMonth: TravelHighlights['favouriteTravelMonth'];
  for (const [m, count] of monthCounts.entries()) {
    if (!favouriteTravelMonth || count > favouriteTravelMonth.journeyCount) {
      favouriteTravelMonth = {
        monthName: MONTH_NAMES[m] ?? 'Unknown',
        journeyCount: count,
      };
    }
  }

  const sortedIntlTrips = [...trips]
    .filter((t) => t.isInternational)
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

  const firstInternationalTrip = sortedIntlTrips[0]
    ? { title: sortedIntlTrips[0].title, date: sortedIntlTrips[0].startDate }
    : undefined;

  return {
    longestJourney,
    longestFlight,
    mostVisitedCity,
    farthestFromHome,
    mostAdventurousYear,
    favouriteTravelMonth,
    mostVisitedCountry,
    firstFlight,
    firstInternationalTrip,
    highestNewDestinationsYear,
  };
}
