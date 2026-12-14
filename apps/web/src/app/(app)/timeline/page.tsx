'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  COUNTRY_BY_ISO2,
  type Journey,
  type MomentType,
} from '@nomad/core';
import {
  Calendar,
  Camera,
  Car,
  Check,
  Edit3,
  ExternalLink,
  Globe2,
  MapPin,
  Moon,
  Plane,
  Play,
  Plus,
  Ship,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Train,
  Trash2,
  X,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { DataSourceBadge } from '@/components/ui/DataSourceBadge';
import { AddJourneyDialog } from '@/components/ui/AddJourneyDialog';
import { AddSpotDialog } from '@/components/ui/AddSpotDialog';
import { compressImagesToDataUrls } from '@/lib/imageUtils';

export default function TimelinePage() {
  const {
    dataset,
    availableYears,
    deleteJourney,
    deleteTrip,
    updateTrip,
    updateTouristSpot,
    addPhotosToTouristSpot,
    removePhotoFromTouristSpot,
    deleteTouristSpot,
  } = useNomad();

  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftNotes, setDraftNotes] = useState('');

  const [addJourneyOpen, setAddJourneyOpen] = useState(false);
  const [addSpotOpen, setAddSpotOpen] = useState(false);
  const [spotTripId, setSpotTripId] = useState<string | undefined>(undefined);
  const [spotDestId, setSpotDestId] = useState<string | undefined>(undefined);
  const [editingSpotId, setEditingSpotId] = useState<string | null>(null);
  const [draftSpotName, setDraftSpotName] = useState('');
  const [draftSpotCategory, setDraftSpotCategory] = useState<string>('');
  const [draftSpotMomentType, setDraftSpotMomentType] = useState<MomentType>('standard');
  const [draftSpotDate, setDraftSpotDate] = useState('');
  const [draftSpotNote, setDraftSpotNote] = useState('');
  const [draftSpotRating, setDraftSpotRating] = useState<number>(5);

  const dynamicSpotCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const spot of dataset.touristSpots ?? []) {
      const cat = spot.category.trim();
      if (!cat) continue;
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([category, count]) => ({ category, count }));
  }, [dataset.touristSpots]);

  const destMap = useMemo(
    () => new Map(dataset.destinations.map((d) => [d.id, d])),
    [dataset.destinations]
  );

  const groupedByYear = useMemo(() => {
    const yearsToInclude =
      selectedYear === 'all' ? availableYears : [selectedYear];

    return yearsToInclude
      .map((year) => {
        const yearTrips = dataset.trips
          .filter((t) => new Date(t.startDate).getUTCFullYear() === year)
          .sort((a, b) => b.startDate.localeCompare(a.startDate));

        const yearOrphanJourneys = dataset.journeys
          .filter(
            (j) =>
              !j.tripId && new Date(j.startedAt).getUTCFullYear() === year
          )
          .sort((a, b) => b.startedAt.localeCompare(a.startedAt));

        return { year, trips: yearTrips, orphanJourneys: yearOrphanJourneys };
      })
      .filter((g) => g.trips.length > 0 || g.orphanJourneys.length > 0);
  }, [availableYears, selectedYear, dataset.trips, dataset.journeys]);

  const JourneyIcon = ({ type }: { type: Journey['journeyType'] }) => {
    if (type === 'flight') return <Plane className="h-3.5 w-3.5 text-cyan-300" />;
    if (type === 'road') return <Car className="h-3.5 w-3.5 text-emerald-300" />;
    if (type === 'rail') return <Train className="h-3.5 w-3.5 text-violet-300" />;
    return <Ship className="h-3.5 w-3.5 text-blue-300" />;
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono-telemetry text-xs uppercase tracking-[0.24em] text-cyan-400">
            Chronological Mission Log
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-white">
            My Travel Timeline
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-[#070d1f] p-1.5">
            <button
              type="button"
              onClick={() => setSelectedYear('all')}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium ${
                selectedYear === 'all'
                  ? 'bg-cyan-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              All Years
            </button>
            {availableYears.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setSelectedYear(y)}
                className={`font-mono-telemetry rounded-xl px-2.5 py-1.5 text-xs ${
                  selectedYear === y
                    ? 'bg-cyan-400 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                {y}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAddJourneyOpen(true)}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-teal-300 via-cyan-400 to-blue-500 px-4 py-2.5 text-xs font-semibold text-slate-950 shadow-[0_0_24px_rgba(45,212,191,0.3)] transition hover:brightness-110 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Log Journey</span>
          </button>
        </div>
      </div>

      {/* Dynamic Category Filter Pills derived from the user's logged tourist spots */}
      {dynamicSpotCategories.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              selectedCategory === 'all'
                ? 'border-teal-400 bg-teal-400/20 text-teal-200 font-semibold'
                : 'border-white/10 bg-white/5 text-slate-300 hover:border-teal-400/35'
            }`}
          >
            All Categories ({(dataset.touristSpots ?? []).length})
          </button>
          {dynamicSpotCategories.map(({ category, count }) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                selectedCategory === category
                  ? 'border-teal-400 bg-teal-400/20 text-teal-200 font-semibold'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:border-teal-400/35'
              }`}
            >
              {category} ({count})
            </button>
          ))}
        </div>
      )}

      {groupedByYear.length === 0 ? (
        <GlassPanel className="p-10 text-center">
          <Globe2 className="mx-auto h-10 w-10 text-cyan-400/60" />
          <h2 className="font-display mt-3 text-lg font-semibold text-white">
            No journeys logged in this period yet
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Use the Log Journey button or import your Google Timeline in Profile & Settings.
          </p>
        </GlassPanel>
      ) : (
        <div className="space-y-10">
          {groupedByYear.map(({ year, trips, orphanJourneys }) => (
            <section key={year} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-400/20 pb-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono-telemetry text-2xl font-bold text-cyan-300">
                    {year}
                  </span>
                  <span className="text-xs text-slate-400">
                    {trips.length} {trips.length === 1 ? 'trip' : 'trips'}
                  </span>
                </div>
                <Link
                  href={`/universe?year=${year}&autoplay=1`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-400/10 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-400/20"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Replay {year} on Globe</span>
                </Link>
              </div>

              <div className="space-y-4 border-l border-cyan-400/25 pl-5">
                {trips.map((trip) => {
                  const legs = dataset.journeys
                    .filter((j) => j.tripId === trip.id)
                    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
                  const tripDestIds = new Set(
                    legs.flatMap((l) => [l.originDestId, l.destDestId])
                  );
                  const allTripSpots = (dataset.touristSpots ?? []).filter(
                    (s) =>
                      s.tripId === trip.id ||
                      (!s.tripId && tripDestIds.has(s.destinationId))
                  );
                  const tripSpots =
                    selectedCategory === 'all'
                      ? allTripSpots
                      : allTripSpots.filter((s) => s.category === selectedCategory);
                  if (selectedCategory !== 'all' && tripSpots.length === 0) {
                    return null;
                  }
                  const primaryDestId = legs.at(-1)?.destDestId ?? dataset.destinations[0]?.id;
                  const isEditing = editingTripId === trip.id;

                  const monthLabel = new Date(trip.startDate).toLocaleDateString(
                    'en-US',
                    { month: 'short', day: 'numeric', timeZone: 'UTC' }
                  );

                  return (
                    <GlassPanel key={trip.id} className="relative p-5">
                      <span className="absolute -left-[27px] top-6 h-3 w-3 rounded-full border-2 border-cyan-300 bg-[#030712]" />
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-telemetry inline-flex items-center gap-1 text-xs text-cyan-300">
                              <Calendar className="h-3.5 w-3.5" />
                              {monthLabel} · {trip.startDate} → {trip.endDate}
                            </span>
                            <DataSourceBadge
                              source={trip.dataSource}
                              status={trip.verificationStatus}
                            />
                            {trip.isInternational && (
                              <span className="rounded-full border border-blue-400/30 bg-blue-400/10 px-2 py-0.5 text-[10px] uppercase tracking-wider text-blue-300">
                                International
                              </span>
                            )}
                          </div>

                          {isEditing ? (
                            <div className="mt-2 space-y-2">
                              <input
                                type="text"
                                value={draftTitle}
                                onChange={(e) => setDraftTitle(e.target.value)}
                                className="w-full rounded-xl border border-cyan-400/40 bg-[#070d1f] px-3 py-1.5 text-sm font-semibold text-white"
                              />
                              <textarea
                                rows={2}
                                value={draftNotes}
                                onChange={(e) => setDraftNotes(e.target.value)}
                                className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-1.5 text-xs text-slate-200"
                              />
                            </div>
                          ) : (
                            <>
                              <h2 className="font-display text-lg font-bold text-white">
                                {trip.title}
                              </h2>
                              {trip.notes && (
                                <p className="text-xs text-slate-300">{trip.notes}</p>
                              )}
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isEditing ? (
                            <button
                              type="button"
                              onClick={() => {
                                updateTrip(trip.id, {
                                  title: draftTitle,
                                  notes: draftNotes,
                                });
                                setEditingTripId(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-slate-950"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Save
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTripId(trip.id);
                                setDraftTitle(trip.title);
                                setDraftNotes(trip.notes ?? '');
                              }}
                              aria-label="Edit trip"
                              className="rounded-xl border border-white/10 p-2 text-slate-400 hover:border-cyan-400/40 hover:text-white"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteTrip(trip.id)}
                            aria-label="Delete trip"
                            className="rounded-xl border border-white/10 p-2 text-slate-400 hover:border-rose-400/40 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Legs inside trip */}
                      {legs.length > 0 && (
                        <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
                          {legs.map((leg) => {
                            const origin = destMap.get(leg.originDestId);
                            const dest = destMap.get(leg.destDestId);
                            const countryName = dest
                              ? COUNTRY_BY_ISO2.get(dest.countryIso2)?.name ?? dest.countryIso2
                              : '';
                            return (
                              <div
                                key={leg.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2 text-xs"
                              >
                                <div className="flex items-center gap-2.5">
                                  <JourneyIcon type={leg.journeyType} />
                                  <span className="font-medium text-slate-100">
                                    {origin?.name ?? 'Origin'} → {dest?.name ?? 'Destination'}
                                  </span>
                                  {countryName && (
                                    <span className="text-[11px] text-slate-400">
                                      ({countryName})
                                    </span>
                                  )}
                                  {leg.flight?.flightNumber && (
                                    <span className="font-mono-telemetry rounded bg-cyan-400/10 px-1.5 py-0.5 text-[10px] text-cyan-300">
                                      {leg.flight.flightNumber}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="font-mono-telemetry text-slate-300">
                                    {Math.round(leg.distanceKm).toLocaleString()} km ·{' '}
                                    {(leg.durationMinutes / 60).toFixed(1)}h
                                    {leg.isDurationEstimated ? ' (est.)' : ''}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => deleteJourney(leg.id)}
                                    aria-label="Delete leg"
                                    className="text-slate-500 hover:text-rose-300"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Linked Tourist Spots, Reviews & Photos inside this Journey */}
                      <div className="mt-4 space-y-2.5 border-t border-teal-400/15 pt-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300">
                            <MapPin className="h-3.5 w-3.5" />
                            <span>Tourist Spots Visited ({tripSpots.length})</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSpotTripId(trip.id);
                              setSpotDestId(primaryDestId);
                              setAddSpotOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-400/35 bg-teal-400/10 px-2.5 py-1 text-[11px] font-semibold text-teal-200 transition hover:bg-teal-400/20"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Add Tourist Spot</span>
                          </button>
                        </div>

                        {tripSpots.length > 0 && (
                          <div className="grid gap-3 md:grid-cols-2">
                            {tripSpots.map((spot) => {
                              const dest = destMap.get(spot.destinationId);
                              const spotCoords = spot.coords ?? dest?.coords;
                              const isEditingSpot = editingSpotId === spot.id;

                              const momentBadge =
                                spot.momentType === 'sunrise'
                                  ? { label: 'Sunrise', icon: Sunrise, cls: 'border-amber-300/40 bg-amber-400/15 text-amber-200' }
                                  : spot.momentType === 'sunset'
                                  ? { label: 'Sunset', icon: Sunset, cls: 'border-rose-400/40 bg-rose-400/15 text-rose-200' }
                                  : spot.momentType === 'night'
                                  ? { label: 'Night Sky', icon: Moon, cls: 'border-violet-400/40 bg-violet-400/15 text-violet-200' }
                                  : { label: 'Daytime', icon: Sun, cls: 'border-cyan-400/30 bg-cyan-400/10 text-cyan-200' };
                              const MomentIcon = momentBadge.icon;

                              return (
                                <div
                                  key={spot.id}
                                  className="flex flex-col justify-between space-y-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-3.5"
                                >
                                  <div className="space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                      <div>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${momentBadge.cls}`}>
                                            <MomentIcon className="h-3 w-3" />
                                            <span>{momentBadge.label}</span>
                                          </span>
                                          <span className="rounded-full border border-teal-400/25 bg-teal-400/10 px-2 py-0.5 text-[10px] font-medium text-teal-200">
                                            {spot.category}
                                          </span>
                                        </div>
                                        <h3 className="font-display mt-1.5 text-sm font-bold text-white">
                                          {spot.name}
                                        </h3>
                                        {dest && (
                                          <p className="text-[11px] text-teal-300">
                                            {dest.name} · {spot.visitedAt}
                                          </p>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-1">
                                        {isEditingSpot ? (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              updateTouristSpot(spot.id, {
                                                name: draftSpotName.trim() || spot.name,
                                                category: draftSpotCategory.trim() || spot.category,
                                                momentType: draftSpotMomentType,
                                                visitedAt: draftSpotDate || spot.visitedAt,
                                                reviewNote: draftSpotNote,
                                                rating: draftSpotRating,
                                              });
                                              setEditingSpotId(null);
                                            }}
                                            className="inline-flex items-center gap-1 rounded-lg bg-teal-400 px-2 py-1 text-[11px] font-semibold text-slate-950"
                                          >
                                            <Check className="h-3 w-3" />
                                            Save
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingSpotId(spot.id);
                                              setDraftSpotName(spot.name);
                                              setDraftSpotCategory(spot.category);
                                              setDraftSpotMomentType(spot.momentType);
                                              setDraftSpotDate(spot.visitedAt);
                                              setDraftSpotNote(spot.reviewNote);
                                              setDraftSpotRating(spot.rating ?? 5);
                                            }}
                                            aria-label="Edit tourist spot"
                                            className="rounded-lg border border-white/10 p-1 text-slate-400 hover:border-teal-400/40 hover:text-white"
                                          >
                                            <Edit3 className="h-3 w-3" />
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => deleteTouristSpot(spot.id)}
                                          aria-label="Delete tourist spot"
                                          className="rounded-lg border border-white/10 p-1 text-slate-400 hover:border-rose-400/40 hover:text-rose-300"
                                        >
                                          <Trash2 className="h-3 w-3" />
                                        </button>
                                      </div>
                                    </div>

                                    {isEditingSpot ? (
                                      <div className="space-y-2">
                                        <input
                                          type="text"
                                          value={draftSpotName}
                                          onChange={(e) => setDraftSpotName(e.target.value)}
                                          placeholder="Spot or hotel name..."
                                          className="w-full rounded-lg border border-teal-400/40 bg-[#070d1f] px-2.5 py-1.5 text-xs font-semibold text-white outline-none"
                                        />
                                        <div className="grid grid-cols-3 gap-1.5">
                                          <div>
                                            <input
                                              type="text"
                                              list={`timeline-spot-cats-${spot.id}`}
                                              value={draftSpotCategory}
                                              onChange={(e) => setDraftSpotCategory(e.target.value)}
                                              placeholder="Category..."
                                              className="w-full rounded-lg border border-white/15 bg-[#070d1f] px-2 py-1 text-[11px] text-white outline-none"
                                            />
                                            <datalist id={`timeline-spot-cats-${spot.id}`}>
                                              {dynamicSpotCategories.map(({ category }) => (
                                                <option key={category} value={category} />
                                              ))}
                                            </datalist>
                                          </div>
                                          <select
                                            value={draftSpotMomentType}
                                            onChange={(e) =>
                                              setDraftSpotMomentType(e.target.value as MomentType)
                                            }
                                            className="rounded-lg border border-white/15 bg-[#070d1f] px-2 py-1 text-[11px] text-white outline-none"
                                          >
                                            <option value="standard">Daytime</option>
                                            <option value="sunrise">Sunrise</option>
                                            <option value="sunset">Sunset</option>
                                            <option value="night">Night Sky</option>
                                          </select>
                                          <input
                                            type="date"
                                            value={draftSpotDate}
                                            onChange={(e) => setDraftSpotDate(e.target.value)}
                                            className="rounded-lg border border-white/15 bg-[#070d1f] px-2 py-1 text-[11px] text-white outline-none"
                                          />
                                        </div>
                                        <div className="flex items-center gap-1">
                                          {[1, 2, 3, 4, 5].map((star) => (
                                            <button
                                              key={star}
                                              type="button"
                                              onClick={() => setDraftSpotRating(star)}
                                              className="p-0.5"
                                            >
                                              <Star
                                                className={`h-3.5 w-3.5 ${
                                                  star <= draftSpotRating
                                                    ? 'fill-amber-400 text-amber-400'
                                                    : 'text-slate-600'
                                                }`}
                                              />
                                            </button>
                                          ))}
                                        </div>
                                        <textarea
                                          rows={2}
                                          value={draftSpotNote}
                                          onChange={(e) => setDraftSpotNote(e.target.value)}
                                          placeholder="Write your review, note, or memory..."
                                          className="w-full rounded-lg border border-teal-400/40 bg-[#070d1f] px-2.5 py-1.5 text-xs text-white outline-none"
                                        />
                                      </div>
                                    ) : (
                                      <>
                                        {spot.rating && (
                                          <div className="flex items-center gap-0.5">
                                            {Array.from({ length: 5 }, (_, idx) => (
                                              <Star
                                                key={idx}
                                                className={`h-3 w-3 ${
                                                  idx < spot.rating!
                                                    ? 'fill-amber-400 text-amber-400'
                                                    : 'text-slate-700'
                                                }`}
                                              />
                                            ))}
                                          </div>
                                        )}
                                        <p className="text-xs leading-relaxed text-slate-300">
                                          {spot.reviewNote || 'No review added yet — click edit to write a memory.'}
                                        </p>
                                      </>
                                    )}
                                  </div>

                                  <div className="space-y-2 border-t border-white/10 pt-2">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-teal-400/30 bg-teal-400/10 px-2 py-1 text-[10px] font-semibold text-teal-200 hover:bg-teal-400/20">
                                        <Camera className="h-3 w-3" />
                                        <span>+ Add Pictures ({spot.photoDataUrls.length})</span>
                                        <input
                                          type="file"
                                          multiple
                                          accept="image/*"
                                          onChange={async (e) => {
                                            const files = Array.from(e.target.files ?? []);
                                            if (!files.length) return;
                                            const urls = await compressImagesToDataUrls(files);
                                            addPhotosToTouristSpot(spot.id, urls);
                                          }}
                                          className="sr-only"
                                        />
                                      </label>
                                      {spotCoords && (
                                        <div className="flex flex-wrap items-center gap-3">
                                          <Link
                                            href={`/universe?lat=${spotCoords.lat.toFixed(4)}&lng=${spotCoords.lng.toFixed(4)}&spot=${encodeURIComponent(spot.id)}`}
                                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-300 hover:underline"
                                          >
                                            <Globe2 className="h-3 w-3" />
                                            <span>Show on Globe →</span>
                                          </Link>
                                          <a
                                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                              `${spot.name}${dest ? `, ${dest.name}` : ''}`
                                            )}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300 hover:underline"
                                          >
                                            <span>Google Maps</span>
                                            <ExternalLink className="h-3 w-3" />
                                          </a>
                                        </div>
                                      )}
                                    </div>

                                    {spot.photoDataUrls.length > 0 && (
                                      <div className="flex flex-wrap gap-1.5">
                                        {spot.photoDataUrls.map((url, idx) => (
                                          <div
                                            key={idx}
                                            className="relative h-14 w-16 overflow-hidden rounded-lg border border-white/15"
                                          >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                              src={url}
                                              alt={`${spot.name} photo ${idx + 1}`}
                                              className="h-full w-full object-cover"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => removePhotoFromTouristSpot(spot.id, idx)}
                                              aria-label="Remove picture"
                                              className="absolute right-0.5 top-0.5 rounded-full bg-black/75 p-0.5 text-white"
                                            >
                                              <X className="h-2.5 w-2.5" />
                                            </button>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </GlassPanel>
                  );
                })}

                {orphanJourneys.map((leg) => {
                  const origin = destMap.get(leg.originDestId);
                  const dest = destMap.get(leg.destDestId);
                  return (
                    <GlassPanel key={leg.id} className="relative flex flex-wrap items-center justify-between gap-2 p-4 text-xs">
                      <span className="absolute -left-[27px] top-5 h-2.5 w-2.5 rounded-full bg-blue-400" />
                      <div className="flex items-center gap-2.5">
                        <JourneyIcon type={leg.journeyType} />
                        <span className="font-medium text-white">
                          {origin?.name ?? 'Origin'} → {dest?.name ?? 'Destination'}
                        </span>
                        <span className="font-mono-telemetry text-slate-400">
                          {leg.startedAt.slice(0, 10)}
                        </span>
                        <DataSourceBadge source={leg.dataSource} status={leg.verificationStatus} />
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-telemetry text-cyan-300">
                          {Math.round(leg.distanceKm).toLocaleString()} km
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteJourney(leg.id)}
                          aria-label="Delete journey"
                          className="text-slate-500 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </GlassPanel>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Photo Memory Pins Section */}
      {dataset.photos.length > 0 && (
        <GlassPanel className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-violet-300" />
            <h2 className="font-display text-base font-semibold text-white">
              Extracted Photo Location Memories ({dataset.photos.length})
            </h2>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {dataset.photos.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs"
              >
                <p className="font-medium text-white">{p.caption || 'Photo Memory'}</p>
                <p className="font-mono-telemetry mt-1 text-[11px] text-slate-400">
                  {p.takenAt?.slice(0, 10) ?? 'Date unknown'} ·{' '}
                  {p.exifCoords
                    ? `${p.exifCoords.lat.toFixed(2)}, ${p.exifCoords.lng.toFixed(2)}`
                    : 'No GPS'}
                </p>
              </div>
            ))}
          </div>
        </GlassPanel>
      )}

      <AddJourneyDialog
        open={addJourneyOpen}
        onClose={() => setAddJourneyOpen(false)}
      />

      <AddSpotDialog
        open={addSpotOpen}
        defaultTripId={spotTripId}
        defaultDestinationId={spotDestId}
        onClose={() => setAddSpotOpen(false)}
      />
    </div>
  );
}
