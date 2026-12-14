import { NextRequest, NextResponse } from 'next/server';
import {
  classifyTravelPersonality,
  computeTravelCoverage,
  computeTravelStatistics,
  createDemoTravelDataset,
} from '@nomad/core';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  const demo = createDemoTravelDataset();

  // Private by default: only return public summary when visibility !== 'private'
  if (
    username.toLowerCase() === demo.socialProfile.username.toLowerCase() &&
    demo.socialProfile.visibility === 'private'
  ) {
    return NextResponse.json(
      { error: 'Profile is private by default.' },
      { status: 403 }
    );
  }

  const stats = computeTravelStatistics(demo.destinations, demo.trips, demo.journeys);
  const coverage = computeTravelCoverage(demo.destinations, demo.journeys);
  const personality = classifyTravelPersonality(stats, coverage, demo.destinations, demo.trips);

  return NextResponse.json({
    socialProfile: demo.socialProfile,
    personality,
    metrics: {
      countriesVisited: demo.socialProfile.showCountries ? coverage.countriesVisited : undefined,
      citiesVisited: demo.socialProfile.showCities ? stats.citiesVisited : undefined,
      totalDistanceKm: demo.socialProfile.showDistances ? stats.totalDistanceKm : undefined,
      flightHours: demo.socialProfile.showDistances ? stats.flightHours : undefined,
      continentsExplored: coverage.continentsExplored,
    },
  });
}
