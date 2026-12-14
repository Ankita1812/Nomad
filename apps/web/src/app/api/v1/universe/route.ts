import { NextRequest, NextResponse } from 'next/server';
import {
  classifyTravelPersonality,
  computeTravelCoverage,
  computeTravelHighlights,
  computeTravelStatistics,
  createDemoTravelDataset,
  evaluateAchievements,
  filterDatasetByYear,
  generateTravelInsights,
} from '@nomad/core';

export async function GET(request: NextRequest) {
  const yearParam = request.nextUrl.searchParams.get('year');
  const year = yearParam ? Number(yearParam) : null;
  const dataset = createDemoTravelDataset();

  const sliced = filterDatasetByYear(
    dataset.destinations,
    dataset.trips,
    dataset.journeys,
    Number.isNaN(year) ? null : year
  );

  const statistics = computeTravelStatistics(
    sliced.destinations,
    sliced.trips,
    sliced.journeys
  );
  const coverage = computeTravelCoverage(sliced.destinations, sliced.journeys);
  const highlights = computeTravelHighlights(
    dataset.profile,
    sliced.destinations,
    sliced.trips,
    sliced.journeys
  );
  const personality = classifyTravelPersonality(
    statistics,
    coverage,
    sliced.destinations,
    sliced.trips
  );
  const insights = generateTravelInsights(statistics, coverage, highlights);
  const { achievements } = evaluateAchievements(
    dataset.profile.userId,
    statistics,
    coverage,
    sliced.destinations,
    sliced.journeys
  );

  return NextResponse.json({
    statistics,
    coverage,
    highlights,
    personality,
    insights,
    achievements,
    isDemoActive: dataset.profile.isDemoActive,
  });
}
