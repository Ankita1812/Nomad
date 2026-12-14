'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CITIES_REFERENCE,
  COUNTRIES_REFERENCE,
  COUNTRY_BY_ISO2,
  TOURIST_SPOT_CATEGORIES,
  computeTravelCoverage,
  filterDatasetByYear,
  getCitiesByCountry,
  searchCities,
  type Coordinates,
  type Destination,
  type TouristSpot,
  type TouristSpotCategory,
} from '@nomad/core';
import {
  Compass,
  ExternalLink,
  FastForward,
  Globe2,
  MapPin,
  Navigation,
  Pause,
  Plane,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { LazyNomadGlobe } from '@/components/globe/LazyNomadGlobe';
import { GlassPanel } from '@/components/ui/GlassPanel';
import type { WorldCountryFeature } from '@/components/globe/worldGeo';

const REGION_PRESETS: Array<{ label: string; coords: Coordinates }> = [
  { label: 'Europe', coords: { lat: 48.5, lng: 11.0 } },
  { label: 'Asia & Himalayas', coords: { lat: 28.5, lng: 88.0 } },
  { label: 'North America', coords: { lat: 39.0, lng: -98.0 } },
  { label: 'South America', coords: { lat: -18.0, lng: -64.0 } },
  { label: 'Africa', coords: { lat: 4.0, lng: 21.0 } },
  { label: 'Oceania', coords: { lat: -29.0, lng: 145.0 } },
];

const CONTINENT_TOTALS: Array<{ name: string; approxCountries: number; focus: Coordinates }> = [
  { name: 'Europe', approxCountries: 44, focus: { lat: 49, lng: 12 } },
  { name: 'Asia', approxCountries: 48, focus: { lat: 30, lng: 96 } },
  { name: 'North America', approxCountries: 23, focus: { lat: 38, lng: -97 } },
  { name: 'South America', approxCountries: 12, focus: { lat: -17, lng: -62 } },
  { name: 'Africa', approxCountries: 54, focus: { lat: 2, lng: 22 } },
  { name: 'Oceania', approxCountries: 14, focus: { lat: -27, lng: 145 } },
];

function ExploreInner() {
  const searchParams = useSearchParams();
  const { dataset, availableYears, highlights } = useNomad();

  const initialYearParam = searchParams.get('year');
  const initialAutoplay = searchParams.get('autoplay') === '1';
  const paramLat = searchParams.get('lat');
  const paramLng = searchParams.get('lng');
  const paramSpotId = searchParams.get('spot');

  const [yearFilter, setYearFilter] = useState<number | null>(() => {
    if (!initialYearParam) return null;
    const parsed = Number(initialYearParam);
    return Number.isNaN(parsed) ? null : parsed;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [focusTarget, setFocusTarget] = useState<Coordinates | null>(() => {
    if (paramLat && paramLng) {
      const lat = Number(paramLat);
      const lng = Number(paramLng);
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) return { lat, lng };
    }
    return null;
  });
  const [showFlights, setShowFlights] = useState(true);
  const [showRoadTrips, setShowRoadTrips] = useState(true);
  const [showTouristSpots, setShowTouristSpots] = useState(true);
  const [spotCategoryFilter, setSpotCategoryFilter] = useState<TouristSpotCategory | 'all'>('all');
  const [followPlayback, setFollowPlayback] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<'coverage' | 'expeditions'>('coverage');

  const [selectedDest, setSelectedDest] = useState<Destination | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<WorldCountryFeature | null>(null);
  const [selectedSpot, setSelectedSpot] = useState<TouristSpot | null>(() => {
    if (!paramSpotId) return null;
    return (dataset.touristSpots ?? []).find((s) => s.id === paramSpotId) ?? null;
  });

  useEffect(() => {
    if (paramSpotId && !selectedSpot) {
      const found = (dataset.touristSpots ?? []).find((s) => s.id === paramSpotId);
      if (found) setSelectedSpot(found);
    }
  }, [paramSpotId, dataset.touristSpots, selectedSpot]);

  const sliced = useMemo(
    () =>
      filterDatasetByYear(
        dataset.destinations,
        dataset.trips,
        dataset.journeys,
        yearFilter
      ),
    [dataset.destinations, dataset.trips, dataset.journeys, yearFilter]
  );

  const sortedJourneys = useMemo(
    () =>
      [...sliced.journeys].sort(
        (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime()
      ),
    [sliced.journeys]
  );

  const [playbackCount, setPlaybackCount] = useState<number>(sortedJourneys.length);
  const [isPlaying, setIsPlaying] = useState(initialAutoplay);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);

  useEffect(() => {
    if (initialAutoplay && sortedJourneys.length > 0) {
      setPlaybackCount(1);
      setIsPlaying(true);
    } else {
      setPlaybackCount(sortedJourneys.length);
    }
  }, [sortedJourneys.length, initialAutoplay]);

  useEffect(() => {
    if (!isPlaying) return;
    if (playbackCount >= sortedJourneys.length) {
      setIsPlaying(false);
      return;
    }
    const timer = setInterval(
      () => {
        setPlaybackCount((prev) => {
          if (prev >= sortedJourneys.length) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      },
      speedMultiplier === 2 ? 700 : 1200
    );
    return () => clearInterval(timer);
  }, [isPlaying, playbackCount, sortedJourneys.length, speedMultiplier]);

  const activeJourneys = useMemo(
    () => sortedJourneys.slice(0, playbackCount),
    [sortedJourneys, playbackCount]
  );

  const destById = useMemo(
    () => new Map(dataset.destinations.map((d) => [d.id, d])),
    [dataset.destinations]
  );

  // Rotate globe along with active playback leg when Follow Playback is on
  const currentPlaybackLeg = activeJourneys.at(-1);
  useEffect(() => {
    if (!isPlaying || !followPlayback || !currentPlaybackLeg) return;
    const dest = destById.get(currentPlaybackLeg.destDestId);
    if (dest) {
      setFocusTarget({ ...dest.coords });
    }
  }, [isPlaying, followPlayback, currentPlaybackLeg, destById]);

  const activeDestinations = useMemo(() => {
    if (playbackCount >= sortedJourneys.length) return sliced.destinations;
    const ids = new Set<string>();
    for (const j of activeJourneys) {
      ids.add(j.originDestId);
      ids.add(j.destDestId);
    }
    return sliced.destinations.filter((d) => ids.has(d.id));
  }, [playbackCount, sortedJourneys.length, sliced.destinations, activeJourneys]);

  const filteredSpots = useMemo(() => {
    return (dataset.touristSpots ?? []).filter((s) => {
      if (yearFilter && new Date(s.visitedAt).getUTCFullYear() !== yearFilter) return false;
      if (spotCategoryFilter !== 'all' && s.category !== spotCategoryFilter) return false;
      return true;
    });
  }, [dataset.touristSpots, yearFilter, spotCategoryFilter]);

  const coverage = useMemo(
    () => computeTravelCoverage(activeDestinations, activeJourneys),
    [activeDestinations, activeJourneys]
  );

  const continentCounts = useMemo(() => {
    const visitedByCont = new Map<string, Set<string>>();
    for (const d of activeDestinations) {
      const c = COUNTRY_BY_ISO2.get(d.countryIso2.toUpperCase());
      if (!c) continue;
      const set = visitedByCont.get(c.continent) ?? new Set<string>();
      set.add(c.iso2);
      visitedByCont.set(c.continent, set);
    }
    return CONTINENT_TOTALS.map((cont) => ({
      ...cont,
      visited: visitedByCont.get(cont.name)?.size ?? 0,
    }));
  }, [activeDestinations]);

  const bucketListCities = useMemo(() => {
    const visitedCityIds = new Set(dataset.destinations.map((d) => d.cityId).filter(Boolean));
    const preferredIds = [
      'city-rek',
      'city-kix',
      'city-zqn',
      'city-leh',
      'city-jtr',
      'city-pkr',
      'city-dbv',
      'city-rak',
      'city-tul',
      'city-znz',
    ];
    return preferredIds
      .map((id) => CITIES_REFERENCE.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c && !visitedCityIds.has(c.id)))
      .slice(0, 6);
  }, [dataset.destinations]);

  const selectedCountryMeta = useMemo(() => {
    if (!selectedCountry) return null;
    const iso =
      selectedCountry.iso2 ??
      COUNTRIES_REFERENCE.find(
        (c) => c.name.toLowerCase() === selectedCountry.name.toLowerCase()
      )?.iso2;
    const countryRef = iso ? COUNTRY_BY_ISO2.get(iso.toUpperCase()) : undefined;
    const visitedInCountry = iso
      ? dataset.destinations.filter((d) => d.countryIso2.toUpperCase() === iso.toUpperCase())
      : [];
    const catalogCities = iso ? getCitiesByCountry(iso).slice(0, 6) : [];
    return { countryRef, visitedInCountry, catalogCities };
  }, [selectedCountry, dataset.destinations]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return { cities: [], countries: [] };
    const q = searchQuery.trim().toLowerCase();
    return {
      cities: searchCities(q).slice(0, 6),
      countries: COUNTRIES_REFERENCE.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 4),
    };
  }, [searchQuery]);

  const activePlaybackLabel = currentPlaybackLeg
    ? `${destById.get(currentPlaybackLeg.originDestId)?.name ?? 'Origin'} → ${
        destById.get(currentPlaybackLeg.destDestId)?.name ?? 'Destination'
      } (${Math.round(currentPlaybackLeg.distanceKm).toLocaleString()} km)`
    : 'Complete History';
  const activePlaybackDate =
    currentPlaybackLeg?.startedAt.slice(0, 10) ?? 'All Years';

  return (
    <div className="relative flex min-h-[calc(100dvh-5rem)] flex-col gap-4 p-4 sm:p-6">
      {/* Top Search & Region Teleport Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Explore Globe
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any city, IATA, or country..."
              aria-label="Search cities or countries"
              className="w-full rounded-2xl border border-cyan-400/25 bg-[#070d1f]/90 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
            />
            {searchQuery.trim() && (
              <GlassPanel
                glow
                className="absolute left-0 right-0 top-12 z-30 max-h-72 overflow-y-auto p-2"
              >
                {searchResults.cities.length === 0 && searchResults.countries.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-slate-400">No matching cities or countries.</p>
                ) : (
                  <div className="space-y-1">
                    {searchResults.cities.map((c) => {
                      const visited = dataset.destinations.some((d) => d.cityId === c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setFocusTarget({ ...c.coords });
                            setSearchQuery('');
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-slate-200 hover:bg-cyan-400/15"
                        >
                          <span>
                            {c.name}, {COUNTRY_BY_ISO2.get(c.countryIso2)?.name ?? c.countryIso2}{' '}
                            {c.iataCode ? `(${c.iataCode})` : ''}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] ${
                              visited
                                ? 'bg-cyan-400/20 text-cyan-300'
                                : 'bg-white/10 text-slate-400'
                            }`}
                          >
                            {visited ? 'Visited' : 'Fly to'}
                          </span>
                        </button>
                      );
                    })}
                    {searchResults.countries.map((co) => (
                      <button
                        key={co.iso2}
                        type="button"
                        onClick={() => {
                          setFocusTarget({ ...co.centroid });
                          setSelectedCountry({
                            id: co.iso2,
                            name: co.name,
                            iso2: co.iso2,
                            polygons: [],
                          });
                          setSearchQuery('');
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-blue-200 hover:bg-blue-400/15"
                      >
                        <span>{co.name} (Country)</span>
                        <span className="text-[10px] text-slate-400">{co.continent}</span>
                      </button>
                    ))}
                  </div>
                )}
              </GlassPanel>
            )}
          </div>
        </div>
      </div>

      {/* Region Quick-Teleport & Tourist Category Spotlight Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-teal-300">
            <Navigation className="h-3.5 w-3.5" />
            Fly To:
          </span>
          {REGION_PRESETS.map((reg) => (
            <button
              key={reg.label}
              type="button"
              onClick={() => setFocusTarget({ ...reg.coords })}
              className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200 transition hover:border-teal-400/40 cursor-pointer"
            >
              {reg.label}
            </button>
          ))}
        </div>

        {(() => {
          const spotCats = Array.from(
            new Set((dataset.touristSpots ?? []).map((s) => s.category.trim()).filter(Boolean))
          );
          if (spotCats.length === 0) return null;
          return (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400">Spots Filter:</span>
              <button
                type="button"
                onClick={() => setSpotCategoryFilter('all')}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                  spotCategoryFilter === 'all'
                    ? 'border-rose-400/50 bg-rose-400/15 text-rose-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                }`}
              >
                All
              </button>
              {spotCats.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSpotCategoryFilter(cat)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                    spotCategoryFilter === cat
                      ? 'border-rose-400/50 bg-rose-400/15 text-rose-200'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          );
        })()}
      </div>

      {/* Main Full-Bleed Globe Viewport + Intelligence Sidebar */}
      <div className="grid flex-1 gap-4 lg:grid-cols-12">
        <div className="glass-panel relative overflow-hidden rounded-3xl border border-teal-400/25 lg:col-span-8 xl:col-span-9">
          {/* Year & Layer Controls */}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-2 p-4">
            <div className="globe-overlay-tray pointer-events-auto flex flex-wrap gap-1 rounded-2xl p-1">
              <button
                type="button"
                onClick={() => setYearFilter(null)}
                className={`rounded-xl px-2.5 py-1 text-xs font-medium ${
                  yearFilter === null
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                All
              </button>
              {availableYears.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setYearFilter(y)}
                  className={`font-mono-telemetry rounded-xl px-2.5 py-1 text-xs ${
                    yearFilter === y
                      ? 'bg-cyan-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>

            <div className="globe-overlay-tray pointer-events-auto flex flex-wrap gap-1.5 rounded-2xl p-1">
              <button
                type="button"
                onClick={() => setShowFlights((v) => !v)}
                className={`rounded-xl px-3 py-1 text-xs ${
                  showFlights ? 'bg-cyan-400/20 text-cyan-200' : 'text-slate-400'
                }`}
              >
                Flights
              </button>
              <button
                type="button"
                onClick={() => setShowRoadTrips((v) => !v)}
                className={`rounded-xl px-3 py-1 text-xs ${
                  showRoadTrips ? 'bg-emerald-400/20 text-emerald-200' : 'text-slate-400'
                }`}
              >
                Road &amp; Rail
              </button>
              <button
                type="button"
                onClick={() => setShowTouristSpots((v) => !v)}
                className={`rounded-xl px-3 py-1 text-xs ${
                  showTouristSpots ? 'bg-rose-400/20 text-rose-200' : 'text-slate-400'
                }`}
              >
                Spots ({filteredSpots.length})
              </button>
              <button
                type="button"
                onClick={() => setFollowPlayback((v) => !v)}
                className={`rounded-xl px-3 py-1 text-xs ${
                  followPlayback ? 'bg-teal-400/20 text-teal-200' : 'text-slate-400'
                }`}
              >
                Follow Camera
              </button>
            </div>
          </div>

          <LazyNomadGlobe
            destinations={activeDestinations}
            journeys={activeJourneys}
            touristSpots={filteredSpots}
            showFlights={showFlights}
            showRoadTrips={showRoadTrips}
            showTouristSpots={showTouristSpots}
            autoRotateDefault={false}
            focusTarget={focusTarget}
            heightClassName="h-[480px] lg:h-[600px]"
            onSelectDestination={(d) => {
              setSelectedCountry(null);
              setSelectedSpot(null);
              setSelectedDest(d);
              setFocusTarget({ ...d.coords });
            }}
            onSelectCountry={(c) => {
              setSelectedDest(null);
              setSelectedSpot(null);
              setSelectedCountry(c);
            }}
            onSelectTouristSpot={(spot) => {
              setSelectedDest(null);
              setSelectedCountry(null);
              setSelectedSpot(spot);
              const coords = spot.coords ?? destById.get(spot.destinationId)?.coords;
              if (coords) setFocusTarget({ ...coords });
            }}
          />

          {/* Historical Playback Scrubber & Active Route HUD */}
          <div className="globe-overlay-tray border-x-0 border-b-0 px-4 py-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="inline-flex items-center gap-2 text-teal-200">
                <Plane className="h-3.5 w-3.5 text-cyan-300" />
                <span className="font-medium">{activePlaybackLabel}</span>
              </div>
              <span className="font-mono-telemetry text-[11px] text-cyan-300">
                {playbackCount} / {sortedJourneys.length} legs · {activePlaybackDate}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (playbackCount >= sortedJourneys.length) {
                    setPlaybackCount(1);
                  }
                  setIsPlaying((p) => !p);
                }}
                aria-label={isPlaying ? 'Pause travel playback' : 'Play travel playback'}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-300 to-cyan-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:brightness-110"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play Journey'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setPlaybackCount(sortedJourneys.length);
                }}
                aria-label="Reset playback to full history"
                className="rounded-xl border border-white/15 p-1.5 text-slate-300 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSpeedMultiplier((s) => (s === 1 ? 2 : 1))}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-cyan-400/40"
              >
                <FastForward className="h-3 w-3 text-cyan-300" />
                <span>{speedMultiplier}×</span>
              </button>

              <input
                type="range"
                min={0}
                max={Math.max(1, sortedJourneys.length)}
                value={playbackCount}
                onChange={(e) => {
                  setIsPlaying(false);
                  setPlaybackCount(Number(e.target.value));
                }}
                aria-label="Historical travel playback progress"
                className="min-w-[140px] flex-1 accent-cyan-400"
              />
            </div>
          </div>

          {/* Interactive Popover: City / Tourist Spot / Rich Country Intelligence */}
          {(selectedDest || selectedCountry || selectedSpot) && (
            <GlassPanel glow className="absolute bottom-24 left-4 z-20 max-w-md p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono-telemetry text-[10px] uppercase tracking-widest text-cyan-400">
                    {selectedSpot
                      ? `Tourist Spot · ${TOURIST_SPOT_CATEGORIES.find((c) => c.id === selectedSpot.category)?.label ?? selectedSpot.category}`
                      : selectedDest
                      ? 'City Telemetry'
                      : selectedCountryMeta?.countryRef
                      ? `Country Intel · ${selectedCountryMeta.countryRef.continent}`
                      : 'Country Sector'}
                  </p>
                  <p className="font-display text-base font-bold text-white">
                    {selectedSpot
                      ? selectedSpot.name
                      : selectedDest
                      ? `${selectedDest.name}, ${COUNTRY_BY_ISO2.get(selectedDest.countryIso2)?.name ?? selectedDest.countryIso2}`
                      : selectedCountry?.name}
                  </p>

                  {selectedDest && (
                    <p className="mt-1 text-xs text-slate-300">
                      Visits: {selectedDest.visitCount} · Timezone: {selectedDest.timezone}
                    </p>
                  )}

                  {selectedSpot && (
                    <div className="mt-1.5 space-y-1.5">
                      {selectedSpot.rating && (
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: 5 }, (_, idx) => (
                            <Star
                              key={idx}
                              className={`h-3 w-3 ${
                                idx < selectedSpot.rating!
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                      {selectedSpot.reviewNote && (
                        <p className="text-xs text-slate-300">{selectedSpot.reviewNote}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <Link
                          href="/timeline"
                          className="inline-block text-[11px] font-semibold text-cyan-300 hover:underline"
                        >
                          Open in My Timeline →
                        </Link>
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                            `${selectedSpot.name}${
                              destById.get(selectedSpot.destinationId)?.name
                                ? `, ${destById.get(selectedSpot.destinationId)?.name}`
                                : ''
                            }`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-300 hover:underline"
                        >
                          <span>Google Maps</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  )}

                  {selectedCountry && selectedCountryMeta && (
                    <div className="mt-2 space-y-2 text-xs">
                      {selectedCountryMeta.countryRef && (
                        <p className="text-slate-300">
                          Capital: <strong className="text-white">{selectedCountryMeta.countryRef.capitalCityName}</strong> ·{' '}
                          {selectedCountryMeta.countryRef.landAreaKm2.toLocaleString()} km²
                        </p>
                      )}
                      {selectedCountryMeta.visitedInCountry.length > 0 ? (
                        <p className="text-teal-300">
                          Explored: {selectedCountryMeta.visitedInCountry.map((d) => d.name).join(', ')}
                        </p>
                      ) : (
                        <p className="text-slate-400">Not visited yet — great bucket-list territory.</p>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedDest(null);
                    setSelectedCountry(null);
                    setSelectedSpot(null);
                  }}
                  aria-label="Close popup"
                  className="rounded-lg p-1 text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </GlassPanel>
          )}
        </div>

        {/* Right Intelligence Sidebar: Coverage Engine + Expeditions & Bucket List */}
        <GlassPanel className="flex flex-col justify-between gap-4 p-5 lg:col-span-4 xl:col-span-3">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Globe2 className="h-5 w-5 text-cyan-300" />
                <h2 className="font-display text-base font-bold text-white">
                  Atlas Intel
                </h2>
              </div>
              <div className="flex rounded-xl border border-white/10 bg-white/5 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSidebarTab('coverage')}
                  className={`rounded-lg px-2.5 py-1 font-medium cursor-pointer ${
                    sidebarTab === 'coverage'
                      ? 'bg-teal-400/20 text-teal-200'
                      : 'text-slate-400'
                  }`}
                >
                  Coverage
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarTab('expeditions')}
                  className={`rounded-lg px-2.5 py-1 font-medium cursor-pointer ${
                    sidebarTab === 'expeditions'
                      ? 'bg-teal-400/20 text-teal-200'
                      : 'text-slate-400'
                  }`}
                >
                  Discover
                </button>
              </div>
            </div>

            {sidebarTab === 'coverage' ? (
              <div className="space-y-3">
                <div className="rounded-2xl border border-cyan-400/25 bg-cyan-400/10 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-cyan-200">
                    Sovereign Countries
                  </p>
                  <p className="font-mono-telemetry mt-1 text-2xl font-bold text-white">
                    {coverage.countriesVisited}{' '}
                    <span className="text-sm font-normal text-slate-300">
                      / {coverage.totalCountries} ({coverage.countryCoveragePercent}%)
                    </span>
                  </p>
                </div>

                <div className="rounded-2xl border border-violet-400/25 bg-violet-400/10 p-3.5">
                  <p className="text-[11px] uppercase tracking-wider text-violet-200">
                    Habitable Land Area
                  </p>
                  <p className="font-mono-telemetry mt-1 text-2xl font-bold text-white">
                    {coverage.landAreaCoveragePercent}%
                  </p>
                  <p className="font-mono-telemetry text-[11px] text-violet-200/80">
                    {(coverage.visitedLandAreaKm2 / 1_000_000).toFixed(2)}M km² explored
                  </p>
                </div>

                <div className="space-y-2 pt-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Continent Breakdown (Click to fly)
                  </p>
                  {continentCounts.map((cont) => {
                    const pct = Math.min(100, Math.round((cont.visited / cont.approxCountries) * 100));
                    return (
                      <button
                        key={cont.name}
                        type="button"
                        onClick={() => setFocusTarget({ ...cont.focus })}
                        className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left transition hover:border-teal-400/40 cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-white">{cont.name}</span>
                          <span className="font-mono-telemetry text-teal-300">
                            {cont.visited} / {cont.approxCountries}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-teal-300 to-sky-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
                    Journey Records
                  </p>
                  {highlights.farthestFromHome && (
                    <button
                      type="button"
                      onClick={() => {
                        const dest = dataset.destinations.find(
                          (d) => d.name === highlights.farthestFromHome?.name
                        );
                        if (dest) {
                          setSelectedDest(dest);
                          setFocusTarget({ ...dest.coords });
                        }
                      }}
                      className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-left text-xs hover:border-teal-400/40 cursor-pointer"
                    >
                      <div>
                        <p className="text-[10px] uppercase text-slate-400">Farthest From Home</p>
                        <p className="font-semibold text-white">
                          {highlights.farthestFromHome.name}
                        </p>
                      </div>
                      <span className="font-mono-telemetry text-cyan-300">
                        {highlights.farthestFromHome.distanceKm.toLocaleString()} km
                      </span>
                    </button>
                  )}
                  {highlights.longestFlight && (
                    <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs">
                      <p className="text-[10px] uppercase text-slate-400">Longest Flight</p>
                      <p className="font-semibold text-white">{highlights.longestFlight.label}</p>
                      <p className="font-mono-telemetry text-[11px] text-amber-300">
                        {highlights.longestFlight.distanceKm.toLocaleString()} km
                      </p>
                    </div>
                  )}
                </div>

                {filteredSpots.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                      Matching Tourist Spots ({filteredSpots.length})
                    </p>
                    <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                      {filteredSpots.map((spot) => {
                        const coords = spot.coords ?? destById.get(spot.destinationId)?.coords;
                        return (
                          <button
                            key={spot.id}
                            type="button"
                            onClick={() => {
                              setSelectedSpot(spot);
                              if (coords) setFocusTarget({ ...coords });
                            }}
                            className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 text-left text-xs hover:border-amber-300/40 cursor-pointer"
                          >
                            <span className="flex items-center gap-1.5 truncate text-white">
                              <Sparkles className="h-3 w-3 shrink-0 text-amber-300" />
                              <span className="truncate">{spot.name}</span>
                            </span>
                            <span className="ml-2 shrink-0 text-[10px] uppercase text-teal-300">
                              {spot.category}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {bucketListCities.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                      <Compass className="h-3.5 w-3.5" />
                      <span>Next Horizons (Bucket List)</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {bucketListCities.map((city) => (
                        <button
                          key={city.id}
                          type="button"
                          onClick={() => setFocusTarget({ ...city.coords })}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-400/25 bg-sky-400/10 px-2.5 py-1 text-[11px] text-sky-200 hover:bg-sky-400/20 cursor-pointer"
                        >
                          <MapPin className="h-3 w-3" />
                          <span>{city.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </GlassPanel>
      </div>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-cyan-300">
          Loading Explore Globe...
        </div>
      }
    >
      <ExploreInner />
    </Suspense>
  );
}
