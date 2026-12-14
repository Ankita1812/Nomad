'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  COUNTRY_BY_ISO2,
  TOURIST_SPOT_CATEGORIES,
  filterDatasetByYear,
  searchCities,
  type Coordinates,
  type Destination,
  type TouristSpot,
} from '@nomad/core';
import {
  ExternalLink,
  Globe2,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  Plane,
  Plus,
  Route,
  Search,
  Sparkles,
  Star,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { LazyNomadGlobe } from '@/components/globe/LazyNomadGlobe';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { MetricCounter } from '@/components/ui/MetricCounter';
import type { WorldCountryFeature } from '@/components/globe/worldGeo';

function MyUniverseInner() {
  const searchParams = useSearchParams();
  const {
    dataset,
    selectedYear,
    setSelectedYear,
    availableYears,
    statistics,
    coverage,
    highlights,
    personality,
  } = useNomad();

  const [showFlights, setShowFlights] = useState(true);
  const [showRoadTrips, setShowRoadTrips] = useState(true);
  const [showCountries, setShowCountries] = useState(true);
  const [showTouristSpots, setShowTouristSpots] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [citySearch, setCitySearch] = useState('');
  const [selectedDest, setSelectedDest] = useState<Destination | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<WorldCountryFeature | null>(null);
  const [selectedSpot, setSelectedSpot] = useState<TouristSpot | null>(null);
  const [focusTarget, setFocusTarget] = useState<Coordinates | null>(null);
  const [placesTab, setPlacesTab] = useState<'cities' | 'spots' | 'countries'>('cities');

  useEffect(() => {
    const yearParam = searchParams.get('year');
    if (yearParam) {
      const yr = Number(yearParam);
      if (!Number.isNaN(yr)) setSelectedYear(yr);
    }
    const latParam = searchParams.get('lat');
    const lngParam = searchParams.get('lng');
    if (latParam && lngParam) {
      const lat = Number(latParam);
      const lng = Number(lngParam);
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) setFocusTarget({ lat, lng });
    }
    const spotParam = searchParams.get('spot');
    if (spotParam) {
      const found = (dataset.touristSpots ?? []).find((s) => s.id === spotParam);
      if (found) setSelectedSpot(found);
    }
  }, [searchParams, dataset.touristSpots, setSelectedYear]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  const cityMatches = useMemo(() => {
    if (!citySearch.trim()) return [];
    return searchCities(citySearch).slice(0, 6);
  }, [citySearch]);

  const sliced = useMemo(
    () =>
      filterDatasetByYear(
        dataset.destinations,
        dataset.trips,
        dataset.journeys,
        selectedYear
      ),
    [dataset.destinations, dataset.trips, dataset.journeys, selectedYear]
  );

  const slicedSpots = useMemo(() => {
    const spots = dataset.touristSpots ?? [];
    if (!selectedYear) return spots;
    return spots.filter((s) => new Date(s.visitedAt).getUTCFullYear() === selectedYear);
  }, [dataset.touristSpots, selectedYear]);

  // Ensure every destination referenced by filtered spots is also visible on the globe
  const globeDestinations = useMemo(() => {
    const map = new Map(sliced.destinations.map((d) => [d.id, d]));
    for (const spot of slicedSpots) {
      if (!map.has(spot.destinationId)) {
        const found = dataset.destinations.find((d) => d.id === spot.destinationId);
        if (found) map.set(found.id, found);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [sliced.destinations, slicedSpots, dataset.destinations]);

  const visitedCountriesList = useMemo(() => {
    const byIso = new Map<string, { iso2: string; name: string; destinations: Destination[] }>();
    for (const d of globeDestinations) {
      const iso = d.countryIso2.toUpperCase();
      const entry = byIso.get(iso) ?? {
        iso2: iso,
        name: COUNTRY_BY_ISO2.get(iso)?.name ?? iso,
        destinations: [],
      };
      entry.destinations.push(d);
      byIso.set(iso, entry);
    }
    return Array.from(byIso.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [globeDestinations]);

  const selectedDestJourneys = useMemo(() => {
    if (!selectedDest) return [];
    const destMap = new Map(dataset.destinations.map((d) => [d.id, d]));
    return sliced.journeys
      .filter((j) => j.originDestId === selectedDest.id || j.destDestId === selectedDest.id)
      .map((j) => ({
        journey: j,
        originName: destMap.get(j.originDestId)?.name ?? 'Origin',
        destName: destMap.get(j.destDestId)?.name ?? 'Destination',
      }));
  }, [selectedDest, sliced.journeys, dataset.destinations]);

  const selectedDestSpots = useMemo(() => {
    if (!selectedDest) return [];
    return (dataset.touristSpots ?? []).filter((s) => s.destinationId === selectedDest.id);
  }, [selectedDest, dataset.touristSpots]);

  const selectedCountryDestinations = useMemo(() => {
    if (!selectedCountry?.iso2) return [];
    return globeDestinations.filter(
      (d) => d.countryIso2.toUpperCase() === selectedCountry.iso2?.toUpperCase()
    );
  }, [selectedCountry, globeDestinations]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header + Travel Identity */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-telemetry text-xs uppercase tracking-[0.24em] text-cyan-400">
            Personal Mission Control
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-white sm:text-4xl">
            My Travel Universe
          </h1>
        </div>

        <GlassPanel glow className="flex items-center gap-4 px-5 py-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-400/10"
            style={{ color: personality.accentColor }}
          >
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Travel Identity
            </p>
            <p className="font-display text-base font-bold text-white">
              {personality.title}
            </p>
            <p className="text-[11px] text-cyan-300/90">{personality.tagline}</p>
          </div>
        </GlassPanel>
      </div>

      {/* Central Interactive 3D Globe Stage */}
      <div
        className={
          isFullscreen
            ? 'fixed inset-3 z-50 overflow-hidden rounded-3xl border border-teal-400/35 bg-[#02050c] shadow-2xl'
            : 'glass-panel relative overflow-hidden rounded-3xl border border-teal-400/25'
        }
      >
        {/* Top Overlay Controls: Year Filter & Layer Toggles */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="globe-overlay-tray pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl p-1.5">
            <button
              type="button"
              onClick={() => setSelectedYear(null)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                selectedYear === null
                  ? 'bg-cyan-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              All Time
            </button>
            {availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`font-mono-telemetry rounded-xl px-2.5 py-1.5 text-xs transition ${
                  selectedYear === yr
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <div className="globe-overlay-tray pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl p-1.5">
            <button
              type="button"
              onClick={() => setShowFlights((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                showFlights
                  ? 'border border-cyan-400/40 bg-cyan-400/15 text-cyan-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Plane className="h-3.5 w-3.5" />
              <span>Flights</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRoadTrips((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                showRoadTrips
                  ? 'border border-emerald-400/40 bg-emerald-400/15 text-emerald-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Route className="h-3.5 w-3.5" />
              <span>Road & Rail</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCountries((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                showCountries
                  ? 'border border-blue-400/40 bg-blue-400/15 text-blue-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Countries</span>
            </button>
            <button
              type="button"
              onClick={() => setShowTouristSpots((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                showTouristSpots
                  ? 'border border-rose-400/40 bg-rose-400/15 text-rose-200'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Spots</span>
            </button>
          </div>
        </div>

        {/* Bottom-Left City Search & Full-Screen Toggle */}
        <div className="pointer-events-none absolute bottom-16 left-4 z-10 flex flex-wrap items-center gap-2 sm:bottom-4 sm:left-48">
          <div className="relative pointer-events-auto">
            <div className="flex items-center rounded-xl border border-sky-300/25 bg-[#050d1f]/85 px-2.5 py-1 text-xs shadow-lg backdrop-blur-md">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#38bdf8]" />
              <input
                type="text"
                value={citySearch}
                onChange={(e) => setCitySearch(e.target.value)}
                placeholder="Fly to city..."
                className="w-28 bg-transparent px-1.5 py-0.5 text-[11px] text-[#f8fafc] placeholder:text-[#94a3b8] outline-none sm:w-36"
              />
              {citySearch && (
                <button
                  type="button"
                  onClick={() => setCitySearch('')}
                  aria-label="Clear city search"
                  className="text-[#94a3b8] hover:text-[#f8fafc]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            {cityMatches.length > 0 && (
              <div className="absolute bottom-full left-0 mb-1.5 w-52 overflow-hidden rounded-xl border border-sky-300/25 bg-[#050d1f]/95 p-1 shadow-xl backdrop-blur-md">
                {cityMatches.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setFocusTarget({ ...c.coords });
                      setCitySearch('');
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11px] text-[#f8fafc] transition hover:bg-sky-400/20"
                  >
                    <span className="truncate font-medium">{c.name}</span>
                    <span className="ml-2 text-[10px] text-[#38bdf8]">{c.countryIso2}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border border-sky-300/25 bg-[#050d1f]/85 px-3 py-1.5 text-[11px] font-semibold text-[#e2e8f0] shadow-lg backdrop-blur-md transition hover:border-sky-300/50 hover:text-[#38bdf8]"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Exit Full Screen</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Full Screen</span>
              </>
            )}
          </button>
        </div>

        <LazyNomadGlobe
          destinations={globeDestinations}
          journeys={sliced.journeys}
          touristSpots={slicedSpots}
          showFlights={showFlights}
          showRoadTrips={showRoadTrips}
          showCountries={showCountries}
          showTouristSpots={showTouristSpots}
          focusTarget={focusTarget}
          heightClassName={isFullscreen ? 'h-full min-h-[calc(100dvh-1.5rem)]' : 'h-[440px] sm:h-[520px] lg:h-[560px]'}
          onSelectDestination={(dest) => {
            setSelectedCountry(null);
            setSelectedSpot(null);
            setSelectedDest(dest);
            setFocusTarget({ ...dest.coords });
          }}
          onSelectCountry={(country) => {
            setSelectedDest(null);
            setSelectedSpot(null);
            setSelectedCountry(country);
          }}
          onSelectTouristSpot={(spot) => {
            setSelectedDest(null);
            setSelectedCountry(null);
            setSelectedSpot(spot);
            const coords =
              spot.coords ??
              dataset.destinations.find((d) => d.id === spot.destinationId)?.coords;
            if (coords) setFocusTarget({ ...coords });
          }}
        />

        {/* Selected City History Popover */}
        {selectedDest && (
          <GlassPanel
            glow
            className="absolute bottom-16 left-4 right-4 z-20 max-w-md p-4 sm:left-4 sm:right-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono-telemetry text-[10px] uppercase tracking-widest text-cyan-400">
                  Destination Telemetry
                </p>
                <h2 className="font-display text-lg font-bold text-white">
                  {selectedDest.name},{' '}
                  {COUNTRY_BY_ISO2.get(selectedDest.countryIso2)?.name ?? selectedDest.countryIso2}
                </h2>
                <p className="mt-0.5 text-xs text-slate-300">
                  Visited {selectedDest.visitCount} {selectedDest.visitCount === 1 ? 'time' : 'times'} · First:{' '}
                  {selectedDest.firstVisitedAt.slice(0, 10)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDest(null)}
                aria-label="Close city details"
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {selectedDestJourneys.length > 0 && (
              <div className="mt-3 max-h-28 space-y-1.5 overflow-y-auto border-t border-white/10 pt-2.5">
                {selectedDestJourneys.map(({ journey, originName, destName }) => (
                  <div
                    key={journey.id}
                    className="flex items-center justify-between text-xs text-slate-300"
                  >
                    <span>
                      {originName} → {destName}
                    </span>
                    <span className="font-mono-telemetry text-cyan-300">
                      {Math.round(journey.distanceKm).toLocaleString()} km · {journey.startedAt.slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-3 space-y-2 border-t border-white/10 pt-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-teal-300">
                  Tourist Spots ({selectedDestSpots.length})
                </span>
                <Link
                  href="/timeline"
                  className="text-[11px] font-semibold text-cyan-300 hover:underline"
                >
                  Manage in Timeline →
                </Link>
              </div>
              {selectedDestSpots.map((spot) => (
                <div
                  key={spot.id}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px]"
                >
                  <div className="flex items-center justify-between text-white">
                    <span className="font-semibold">{spot.name}</span>
                    <span className="uppercase text-amber-300">{spot.momentType}</span>
                  </div>
                  {spot.reviewNote && (
                    <p className="mt-0.5 line-clamp-2 text-slate-400">{spot.reviewNote}</p>
                  )}
                </div>
              ))}
            </div>
          </GlassPanel>
        )}

        {/* Selected Tourist Spot Popover */}
        {selectedSpot && (
          <GlassPanel
            glow
            className="absolute bottom-16 left-4 right-4 z-20 max-w-md p-4 sm:left-4 sm:right-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono-telemetry text-[10px] uppercase tracking-widest text-rose-300">
                  Tourist Spot · {selectedSpot.momentType}
                </p>
                <h2 className="font-display text-lg font-bold text-white">
                  {selectedSpot.name}
                </h2>
                <p className="mt-0.5 text-xs text-teal-300">
                  {dataset.destinations.find((d) => d.id === selectedSpot.destinationId)?.name ?? 'Destination'} · {selectedSpot.visitedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSpot(null)}
                aria-label="Close tourist spot details"
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {selectedSpot.rating && (
              <div className="mt-2 flex items-center gap-0.5">
                {Array.from({ length: 5 }, (_, idx) => (
                  <Star
                    key={idx}
                    className={`h-3.5 w-3.5 ${
                      idx < selectedSpot.rating! ? 'fill-amber-400 text-amber-400' : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>
            )}
            {selectedSpot.reviewNote && (
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {selectedSpot.reviewNote}
              </p>
            )}
            {selectedSpot.photoDataUrls.length > 0 && (
              <div className="mt-2.5 flex gap-1.5 overflow-x-auto">
                {selectedSpot.photoDataUrls.map((url, idx) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={idx}
                    src={url}
                    alt={selectedSpot.name}
                    className="h-14 w-16 shrink-0 rounded-lg border border-white/15 object-cover"
                  />
                ))}
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
              <Link
                href="/timeline"
                className="text-xs font-semibold text-cyan-300 hover:underline"
              >
                Edit Review or Add Pictures in My Timeline →
              </Link>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  `${selectedSpot.name}${
                    dataset.destinations.find((d) => d.id === selectedSpot.destinationId)?.name
                      ? `, ${dataset.destinations.find((d) => d.id === selectedSpot.destinationId)?.name}`
                      : ''
                  }`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 hover:underline"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </GlassPanel>
        )}

        {/* Selected Country Popover */}
        {selectedCountry && (
          <GlassPanel
            glow
            className="absolute bottom-16 left-4 right-4 z-20 max-w-md p-4 sm:left-4 sm:right-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono-telemetry text-[10px] uppercase tracking-widest text-blue-400">
                  Country Sector
                </p>
                <h2 className="font-display text-lg font-bold text-white">
                  {selectedCountry.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-300">
                  {selectedCountryDestinations.length > 0
                    ? `${selectedCountryDestinations.length} visited destination(s) logged here`
                    : 'Not yet explored in this filter range'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCountry(null)}
                aria-label="Close country details"
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {selectedCountryDestinations.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5">
                {selectedCountryDestinations.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setSelectedCountry(null);
                      setSelectedDest(d);
                      setFocusTarget({ ...d.coords });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1 text-xs text-cyan-200 hover:bg-cyan-400/20"
                  >
                    <MapPin className="h-3 w-3" />
                    <span>{d.name}</span>
                  </button>
                ))}
              </div>
            )}
          </GlassPanel>
        )}
      </div>

      {/* All Places Visited Interactive Directory (syncs directly with 3D Globe) */}
      <GlassPanel className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono-telemetry text-[11px] uppercase tracking-[0.2em] text-teal-300">
              All Places Visited
            </p>
            <h2 className="font-display text-lg font-bold text-white">
              Click any city, spot, or country to rotate the globe there
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 p-1 text-xs">
            <button
              type="button"
              onClick={() => setPlacesTab('cities')}
              className={`rounded-lg px-3 py-1.5 font-medium transition cursor-pointer ${
                placesTab === 'cities'
                  ? 'bg-teal-400/20 text-teal-200 font-semibold'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              Cities ({globeDestinations.length})
            </button>
            <button
              type="button"
              onClick={() => setPlacesTab('spots')}
              className={`rounded-lg px-3 py-1.5 font-medium transition cursor-pointer ${
                placesTab === 'spots'
                  ? 'bg-teal-400/20 text-teal-200 font-semibold'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              Tourist Places ({slicedSpots.length})
            </button>
            <button
              type="button"
              onClick={() => setPlacesTab('countries')}
              className={`rounded-lg px-3 py-1.5 font-medium transition cursor-pointer ${
                placesTab === 'countries'
                  ? 'bg-teal-400/20 text-teal-200 font-semibold'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              Countries ({visitedCountriesList.length})
            </button>
          </div>
        </div>

        <div className="mt-4">
          {placesTab === 'cities' && (
            globeDestinations.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {globeDestinations.map((dest) => {
                  const countryName =
                    COUNTRY_BY_ISO2.get(dest.countryIso2)?.name ?? dest.countryIso2;
                  const active = selectedDest?.id === dest.id;
                  return (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => {
                        setSelectedCountry(null);
                        setSelectedSpot(null);
                        setSelectedDest(dest);
                        setFocusTarget({ ...dest.coords });
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition cursor-pointer ${
                        active
                          ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200 font-semibold'
                          : 'border-white/10 bg-white/5 text-slate-200 hover:border-teal-400/40'
                      }`}
                    >
                      <MapPin className="h-3.5 w-3.5 text-teal-300" />
                      <span>{dest.name}</span>
                      <span className="text-[11px] text-slate-400">
                        {countryName} · {dest.visitCount}×
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No cities logged in this view yet. Add a journey or clear the year filter above.
              </p>
            )
          )}

          {placesTab === 'spots' && (
            slicedSpots.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {slicedSpots.map((spot) => {
                  const dest = dataset.destinations.find((d) => d.id === spot.destinationId);
                  const catLabel =
                    TOURIST_SPOT_CATEGORIES.find((c) => c.id === spot.category)?.label ??
                    spot.category;
                  const active = selectedSpot?.id === spot.id;
                  return (
                    <button
                      key={spot.id}
                      type="button"
                      onClick={() => {
                        setSelectedDest(null);
                        setSelectedCountry(null);
                        setSelectedSpot(spot);
                        const coords = spot.coords ?? dest?.coords;
                        if (coords) setFocusTarget({ ...coords });
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition cursor-pointer ${
                        active
                          ? 'border-rose-400 bg-rose-400/20 text-rose-200 font-semibold'
                          : 'border-white/10 bg-white/5 text-slate-200 hover:border-teal-400/40'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                      <span>{spot.name}</span>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-teal-200">
                        {catLabel}
                      </span>
                      {dest && <span className="text-[11px] text-slate-400">· {dest.name}</span>}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No tourist places logged yet. Add beaches, treks, mountains, or temples in My Timeline.
              </p>
            )
          )}

          {placesTab === 'countries' && (
            visitedCountriesList.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {visitedCountriesList.map((country) => (
                  <button
                    key={country.iso2}
                    type="button"
                    onClick={() => {
                      const centroid =
                        COUNTRY_BY_ISO2.get(country.iso2)?.centroid ??
                        country.destinations[0]?.coords;
                      setSelectedDest(null);
                      setSelectedSpot(null);
                      setSelectedCountry({
                        id: country.iso2,
                        name: country.name,
                        iso2: country.iso2,
                        polygons: [],
                      });
                      if (centroid) setFocusTarget({ ...centroid });
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition cursor-pointer ${
                      selectedCountry?.iso2 === country.iso2
                        ? 'border-sky-400 bg-sky-400/20 text-sky-200 font-semibold'
                        : 'border-white/10 bg-white/5 text-slate-200 hover:border-sky-400/40'
                    }`}
                  >
                    <Globe2 className="h-3.5 w-3.5 text-sky-300" />
                    <span>{country.name}</span>
                    <span className="text-[11px] text-slate-400">
                      ({country.destinations.length})
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No countries explored in this view yet.
              </p>
            )
          )}
        </div>
      </GlassPanel>

      {/* Starter Callout for New Profiles */}
      {dataset.journeys.length === 0 && (
        <GlassPanel
          glow
          className="flex flex-wrap items-center justify-between gap-4 border-teal-400/35 bg-gradient-to-r from-teal-400/10 via-cyan-400/10 to-violet-500/10 p-5"
        >
          <div className="space-y-1">
            <p className="font-mono-telemetry text-[11px] uppercase tracking-[0.2em] text-teal-300">
              Your Profile is Live · {dataset.profile.homeCityName ?? 'Home Base'} Protected
            </p>
            <h2 className="font-display text-lg font-bold text-white">
              Ready to add your journeys?
            </h2>
            <p className="text-xs text-slate-300">
              Log your first flight or road trip, import Google Maps Timeline / Photos in Settings, or explore a sample universe.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/timeline"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-300 to-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Go to My Timeline</span>
            </Link>
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-400/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/20"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import History</span>
            </Link>
          </div>
        </GlassPanel>
      )}

      {/* Hero KPI Telemetry Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <GlassPanel glow className="border-teal-400/30 p-5">
          <p className="text-xs uppercase tracking-wider text-slate-400">Total Distance</p>
          <p className="mt-2 text-3xl font-bold text-teal-200">
            <MetricCounter value={Math.round(statistics.totalDistanceKm)} suffix=" km" />
          </p>
          <p className="font-mono-telemetry mt-1 text-xs text-teal-300">
            {statistics.earthCircumferences.toFixed(2)}× Earth circumferences
          </p>
        </GlassPanel>
        <GlassPanel className="border-sky-400/25 p-5">
          <p className="text-xs uppercase tracking-wider text-slate-400">Cities & Countries</p>
          <p className="mt-2 text-3xl font-bold text-sky-200">
            <MetricCounter value={statistics.citiesVisited} />{' '}
            <span className="text-lg font-normal text-slate-400">
              / {statistics.countriesVisited} countries
            </span>
          </p>
          <p className="font-mono-telemetry mt-1 text-xs text-sky-300">
            {coverage.countryCoveragePercent}% countries · {coverage.landAreaCoveragePercent}% landmass
          </p>
        </GlassPanel>
        <GlassPanel className="border-rose-400/25 p-5">
          <p className="text-xs uppercase tracking-wider text-slate-400">Time in the Sky</p>
          <p className="mt-2 text-3xl font-bold text-rose-200">
            <MetricCounter value={statistics.flightHours} decimals={1} suffix=" hrs" />
          </p>
          <p className="font-mono-telemetry mt-1 text-xs text-rose-300">
            {statistics.numberOfFlights} flights · {Math.round(statistics.totalAirDistanceKm).toLocaleString()} km
          </p>
        </GlassPanel>
        <GlassPanel className="border-amber-400/25 p-5">
          <p className="text-xs uppercase tracking-wider text-slate-400">On the Road</p>
          <p className="mt-2 text-3xl font-bold text-amber-200">
            <MetricCounter value={Math.round(statistics.totalRoadDistanceKm)} suffix=" km" />
          </p>
          <p className="font-mono-telemetry mt-1 text-xs text-amber-300">
            {statistics.roadHours.toFixed(1)} hrs · {statistics.numberOfRoadTrips} road journeys
          </p>
        </GlassPanel>
      </div>

      {/* Complete Travel Statistics & Travel Highlights */}
      <div className="grid gap-6 lg:grid-cols-12">
        <GlassPanel className="p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe2 className="h-5 w-5 text-cyan-300" />
              <h2 className="font-display text-lg font-semibold text-white">
                Complete Travel Telemetry
              </h2>
            </div>
            <Link
              href="/insights"
              className="text-xs font-medium text-cyan-300 hover:underline"
            >
              Deep Insights →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { label: 'Total Distance', value: `${Math.round(statistics.totalDistanceKm).toLocaleString()} km` },
              { label: 'Flight Hours', value: `${statistics.flightHours.toFixed(1)} hrs` },
              { label: 'Hours on the Road', value: `${statistics.roadHours.toFixed(1)} hrs` },
              { label: 'Cities Visited', value: String(statistics.citiesVisited) },
              { label: 'Countries Visited', value: `${statistics.countriesVisited} / 195` },
              { label: 'Continents Explored', value: `${statistics.continentsExplored} / 7` },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-white/10 bg-white/[0.025] p-3"
              >
                <p className="text-[11px] text-slate-400">{item.label}</p>
                <p className="font-mono-telemetry mt-1 text-base font-semibold text-white">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </GlassPanel>

        <GlassPanel className="p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-violet-300" />
              <h2 className="font-display text-lg font-semibold text-white">
                Travel Highlights
              </h2>
            </div>
            <Link
              href="/wrapped"
              className="text-xs font-medium text-violet-300 hover:underline"
            >
              Open Wrapped →
            </Link>
          </div>
          <div className="space-y-2.5">
            {[
              {
                label: 'Longest Flight',
                value: highlights.longestFlight
                  ? `${highlights.longestFlight.label} (${highlights.longestFlight.distanceKm.toLocaleString()} km)`
                  : 'No flights logged',
              },
              {
                label: 'Most Visited City',
                value: highlights.mostVisitedCity
                  ? `${highlights.mostVisitedCity.name}, ${highlights.mostVisitedCity.countryName} (${highlights.mostVisitedCity.visitCount}×)`
                  : 'Add cities to reveal',
              },
              {
                label: 'Farthest from Home',
                value: highlights.farthestFromHome
                  ? `${highlights.farthestFromHome.name} (${highlights.farthestFromHome.distanceKm.toLocaleString()} km)`
                  : 'Set home city in Settings',
              },
              {
                label: 'Most Adventurous Year',
                value: highlights.mostAdventurousYear
                  ? `${highlights.mostAdventurousYear.year} (${highlights.mostAdventurousYear.distanceKm.toLocaleString()} km)`
                  : '—',
              },
            ].map((h) => (
              <div
                key={h.label}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.025] px-3.5 py-2.5 text-xs"
              >
                <span className="text-slate-400">{h.label}</span>
                <span className="font-mono-telemetry text-right font-medium text-slate-100">
                  {h.value}
                </span>
              </div>
            ))}
          </div>
        </GlassPanel>
      </div>
    </div>
  );
}

export default function MyUniversePage() {
  return (
    <Suspense fallback={null}>
      <MyUniverseInner />
    </Suspense>
  );
}
