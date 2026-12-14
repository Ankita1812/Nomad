'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CITIES_REFERENCE,
  COUNTRY_BY_ISO2,
  type Coordinates,
  type JourneyType,
} from '@nomad/core';
import { Car, ExternalLink, MapPin, Plane, Plus, Ship, Train, X } from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { CountryCitySelector, type CitySelectionValue } from '@/components/ui/CountryCitySelector';
import {
  buildGoogleMapsSearchUrl,
  fetchMapSpotSuggestions,
  type SpotSuggestion,
} from '@/lib/spotSuggestions';

interface QueuedJourneyStop {
  id: string;
  name: string;
  category: string;
  coords?: Coordinates;
  reviewNote: string;
}

interface AddJourneyDialogProps {
  open: boolean;
  onClose: () => void;
  defaultDestCityId?: string;
}

export function AddJourneyDialog({ open, onClose, defaultDestCityId }: AddJourneyDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { dataset, addJourney } = useNomad();

  const [journeyType, setJourneyType] = useState<JourneyType>('flight');
  const [originSelection, setOriginSelection] = useState<CitySelectionValue>({ cityId: 'city-lon' });
  const [destSelection, setDestSelection] = useState<CitySelectionValue>({
    cityId: defaultDestCityId ?? 'city-tyo',
  });
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [endedAt, setEndedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [tripTitle, setTripTitle] = useState('');
  const [flightNumber, setFlightNumber] = useState('');
  const [distanceKm, setDistanceKm] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [notes, setNotes] = useState('');
  const [stops, setStops] = useState<QueuedJourneyStop[]>([]);
  const [draftStopName, setDraftStopName] = useState('');
  const [draftStopCategory, setDraftStopCategory] = useState<string>('');
  const [draftStopCoords, setDraftStopCoords] = useState<Coordinates | undefined>(undefined);
  const [draftStopNote, setDraftStopNote] = useState('');
  const [spotSuggestions, setSpotSuggestions] = useState<SpotSuggestion[]>([]);
  const [spotDropdownOpen, setSpotDropdownOpen] = useState(false);
  const [loadingSpotSearch, setLoadingSpotSearch] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const usedSpotCategories = useMemo(
    () =>
      Array.from(
        new Set(
          [
            ...(dataset.touristSpots ?? []).map((s) => s.category.trim()),
            ...stops.map((s) => s.category.trim()),
          ].filter(Boolean)
        )
      ),
    [dataset.touristSpots, stops]
  );

  const destCityContext = useMemo(() => {
    if (destSelection.customPlace?.name) {
      return {
        name: destSelection.customPlace.name,
        coords: COUNTRY_BY_ISO2.get(destSelection.customPlace.countryIso2)?.centroid,
      };
    }
    const city = CITIES_REFERENCE.find((c) => c.id === destSelection.cityId);
    return { name: city?.name ?? '', coords: city?.coords };
  }, [destSelection]);

  useEffect(() => {
    const q = draftStopName.trim();
    if (!open || q.length < 1) {
      setSpotSuggestions([]);
      setLoadingSpotSearch(false);
      return;
    }
    const controller = new AbortController();
    setLoadingSpotSearch(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetchMapSpotSuggestions(
          q,
          destCityContext.name,
          destCityContext.coords,
          controller.signal
        );
        setSpotSuggestions(res);
      } catch {
        // Offline / aborted: user keeps typing freely
      } finally {
        setLoadingSpotSearch(false);
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draftStopName, destCityContext, open]);

  const handleQueueStop = () => {
    const cleanName = draftStopName.trim();
    if (!cleanName) return;
    setStops((prev) => [
      ...prev,
      {
        id: `qspot-${Date.now().toString(36)}-${prev.length}`,
        name: cleanName,
        category: draftStopCategory.trim() || 'Spot',
        coords: draftStopCoords,
        reviewNote: draftStopNote.trim(),
      },
    ]);
    setDraftStopName('');
    setDraftStopCategory('');
    setDraftStopCoords(undefined);
    setDraftStopNote('');
    setSpotSuggestions([]);
    setSpotDropdownOpen(false);
  };

  useEffect(() => {
    if (defaultDestCityId) {
      setDestSelection({ cityId: defaultDestCityId });
    }
  }, [defaultDestCityId]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (endedAt && endedAt < startedAt) {
      setError('End date must be on or after the start date.');
      return;
    }
    const pendingStop = draftStopName.trim()
      ? [
          {
            name: draftStopName.trim(),
            category: draftStopCategory.trim() || 'Spot',
            coords: draftStopCoords,
            reviewNote: draftStopNote.trim(),
          },
        ]
      : [];
    const combinedStops = [
      ...stops.map((s) => ({
        name: s.name,
        category: s.category,
        coords: s.coords,
        reviewNote: s.reviewNote,
      })),
      ...pendingStop,
    ];

    const result = addJourney({
      journeyType,
      originCityId: originSelection.cityId,
      destCityId: destSelection.cityId,
      originCustom: originSelection.customPlace,
      destCustom: destSelection.customPlace,
      startedAt,
      endedAt: endedAt ? `${endedAt}T18:00:00Z` : undefined,
      tripTitle: tripTitle || undefined,
      flightNumber: flightNumber || undefined,
      distanceKm: distanceKm ? Number(distanceKm) : undefined,
      durationMinutes: durationMinutes ? Number(durationMinutes) : undefined,
      notes: notes || undefined,
      stops: combinedStops.length > 0 ? combinedStops : undefined,
    });
    if (!result.ok) {
      setError(result.error ?? 'Unable to save journey.');
      return;
    }
    setTripTitle('');
    setFlightNumber('');
    setDistanceKm('');
    setDurationMinutes('');
    setNotes('');
    setStops([]);
    setDraftStopName('');
    setDraftStopCategory('');
    setDraftStopCoords(undefined);
    setDraftStopNote('');
    setSpotSuggestions([]);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="add-journey-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="w-full"
    >
      <div className="glass-panel-glow max-h-[90vh] w-full overflow-y-auto rounded-3xl p-6 text-slate-100 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-cyan-400/15 pb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-400">
              Flight & Route Telemetry
            </p>
            <h1 id="add-journey-title" className="font-display mt-1 text-2xl font-bold text-white">
              Log a Journey
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:border-cyan-400/40 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { id: 'flight', label: 'Flight', icon: Plane },
                { id: 'road', label: 'Road Trip', icon: Car },
                { id: 'rail', label: 'Rail', icon: Train },
                { id: 'sea', label: 'Sea', icon: Ship },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = journeyType === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setJourneyType(id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                    active
                      ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200 shadow-[0_0_20px_rgba(0,240,255,0.18)]'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-4">
            <CountryCitySelector
              label="Origin City"
              selectedCityId={originSelection.cityId}
              customCityName={originSelection.customPlace?.name ?? ''}
              onSelectCity={(city) => setOriginSelection({ cityId: city.id })}
              onChangeCustomCity={(val) => setOriginSelection(val)}
              allowCustomCity
              showIata
            />

            <CountryCitySelector
              label="Destination City"
              selectedCityId={destSelection.cityId}
              customCityName={destSelection.customPlace?.name ?? ''}
              onSelectCity={(city) => setDestSelection({ cityId: city.id })}
              onChangeCustomCity={(val) => setDestSelection(val)}
              allowCustomCity
              showIata
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-xs text-slate-300">
              <span className="mb-1.5 block font-medium text-slate-200">Start Date</span>
              <input
                type="date"
                required
                value={startedAt}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartedAt(val);
                  if (!endedAt || endedAt < val) setEndedAt(val);
                }}
                className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </label>
            <label className="block text-xs text-slate-300">
              <span className="mb-1.5 block font-medium text-slate-200">End Date</span>
              <input
                type="date"
                required
                min={startedAt}
                value={endedAt}
                onChange={(e) => setEndedAt(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </label>
            <label className="block text-xs text-slate-300">
              <span className="mb-1.5 block font-medium text-slate-200">Trip Name (Optional)</span>
              <input
                type="text"
                placeholder="e.g. Autumn Tokyo Escape"
                value={tripTitle}
                onChange={(e) => setTripTitle(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-xs text-slate-300">
              <span className="mb-1.5 block font-medium text-slate-200">
                Distance km (Auto if blank)
              </span>
              <input
                type="number"
                min={1}
                placeholder="Auto geodesic"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
            </label>
            <label className="block text-xs text-slate-300">
              <span className="mb-1.5 block font-medium text-slate-200">
                Duration min (Est. if blank)
              </span>
              <input
                type="number"
                min={5}
                placeholder="Auto estimate"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
            </label>
            {journeyType === 'flight' ? (
              <label className="block text-xs text-slate-300">
                <span className="mb-1.5 block font-medium text-slate-200">Flight #</span>
                <input
                  type="text"
                  placeholder="e.g. JL044"
                  value={flightNumber}
                  onChange={(e) => setFlightNumber(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                />
              </label>
            ) : (
              <div className="flex items-end pb-2 text-xs text-slate-400">
                Overland / transit route auto-mapped on globe.
              </div>
            )}
          </div>

          <label className="block text-xs text-slate-300">
            <span className="mb-1.5 block font-medium text-slate-200">Memory / Notes</span>
            <textarea
              rows={2}
              placeholder="Highlights, memories, or landmarks..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
            />
          </label>

          {/* Multiple Tourist Spots & Hotels Visited */}
          <div className="rounded-2xl border border-cyan-400/20 bg-white/[0.03] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-white">
                  Tourist Spots &amp; Hotels Visited (Optional)
                </p>
                <p className="text-[11px] text-slate-400">
                  Log hotels, landmarks, beaches, temples, or restaurants visited in{' '}
                  {destCityContext.name || 'your destination'}.
                </p>
              </div>
              {stops.length > 0 && (
                <span className="rounded-full bg-cyan-400/15 px-2.5 py-0.5 text-[11px] font-medium text-cyan-300">
                  {stops.length} queued
                </span>
              )}
            </div>

            {stops.length > 0 && (
              <div className="mt-3 space-y-2">
                {stops.map((stop) => (
                  <div
                    key={stop.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#070d1f]/80 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">{stop.name}</span>
                        <span className="rounded-md bg-teal-400/15 px-1.5 py-0.5 text-[10px] text-teal-300">
                          {stop.category}
                        </span>
                        <a
                          href={buildGoogleMapsSearchUrl(stop.name, destCityContext.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-[10px] text-cyan-300 hover:underline"
                        >
                          <span>Maps</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      </div>
                      {stop.reviewNote && (
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">{stop.reviewNote}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setStops((prev) => prev.filter((item) => item.id !== stop.id))}
                      aria-label={`Remove ${stop.name}`}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-3 grid gap-2.5 sm:grid-cols-[1.4fr_1fr]">
              <div className="relative">
                <input
                  type="text"
                  value={draftStopName}
                  onFocus={() => setSpotDropdownOpen(true)}
                  onBlur={() => setTimeout(() => setSpotDropdownOpen(false), 180)}
                  onChange={(e) => {
                    setDraftStopName(e.target.value);
                    setDraftStopCoords(undefined);
                    setSpotDropdownOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && draftStopName.trim()) {
                      e.preventDefault();
                      handleQueueStop();
                    }
                  }}
                  placeholder={`Search or type spot / hotel in ${destCityContext.name || 'destination'}...`}
                  className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                />
                {spotDropdownOpen && (spotSuggestions.length > 0 || loadingSpotSearch) && (
                  <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-cyan-400/30 bg-[#081024] p-1.5 shadow-2xl">
                    {loadingSpotSearch && spotSuggestions.length === 0 && (
                      <p className="px-2.5 py-2 text-[11px] text-slate-400">
                        Searching live maps...
                      </p>
                    )}
                    {spotSuggestions.map((sug, i) => (
                      <button
                        key={`${sug.name}-${i}`}
                        type="button"
                        onMouseDown={(ev) => {
                          ev.preventDefault();
                          setDraftStopName(sug.name);
                          setDraftStopCoords(sug.coords);
                          setSpotDropdownOpen(false);
                        }}
                        className="flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-cyan-400/15"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-medium text-white">
                            <MapPin className="h-3 w-3 shrink-0 text-cyan-300" />
                            <span className="truncate">{sug.name}</span>
                          </div>
                          {sug.subtitle && (
                            <p className="truncate pl-4 text-[10px] text-slate-400">{sug.subtitle}</p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <input
                  type="text"
                  list="nomad-journey-spot-categories"
                  value={draftStopCategory}
                  onChange={(e) => setDraftStopCategory(e.target.value)}
                  placeholder="Category (e.g. Hotel, Beach, Cafe)"
                  className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                />
                <datalist id="nomad-journey-spot-categories">
                  {usedSpotCategories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={draftStopNote}
                onChange={(e) => setDraftStopNote(e.target.value)}
                placeholder="Optional note (e.g., Amazing rooftop sunset / Great stay)"
                className="flex-1 rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={handleQueueStop}
                disabled={!draftStopName.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-400/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-400/25 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Spot / Hotel</span>
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(0,240,255,0.35)] transition hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              <span>Add to My Universe</span>
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
