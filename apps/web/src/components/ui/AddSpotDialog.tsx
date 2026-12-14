'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CITIES_REFERENCE,
  type Coordinates,
  type MomentType,
} from '@nomad/core';
import { Camera, ExternalLink, MapPin, Plus, Search, Star, Sun, Sunrise, Sunset, Moon, X } from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { CountryCitySelector } from '@/components/ui/CountryCitySelector';
import { compressImagesToDataUrls } from '@/lib/imageUtils';
import {
  buildGoogleMapsSearchUrl,
  fetchMapSpotSuggestions,
  type SpotSuggestion,
} from '@/lib/spotSuggestions';

interface AddSpotDialogProps {
  open: boolean;
  defaultTripId?: string;
  defaultDestinationId?: string;
  onClose: () => void;
}

export function AddSpotDialog({
  open,
  defaultTripId,
  defaultDestinationId,
  onClose,
}: AddSpotDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { dataset, addTouristSpot } = useNomad();

  const [tripId, setTripId] = useState(
    defaultTripId ?? dataset.trips[0]?.id ?? ''
  );
  const [destinationId, setDestinationId] = useState(
    defaultDestinationId ?? dataset.destinations[0]?.id ?? '__new_city__'
  );
  const [newCityId, setNewCityId] = useState(CITIES_REFERENCE[0]?.id ?? 'city-lon');
  const [name, setName] = useState('');
  const [pickedCoords, setPickedCoords] = useState<Coordinates | undefined>(undefined);
  const [category, setCategory] = useState<string>('');
  const [momentType, setMomentType] = useState<MomentType>('standard');
  const [visitedAt, setVisitedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [rating, setRating] = useState<number>(5);
  const [reviewNote, setReviewNote] = useState('');
  const [photoDataUrls, setPhotoDataUrls] = useState<string[]>([]);
  const [liveMapSuggestions, setLiveMapSuggestions] = useState<SpotSuggestion[]>([]);
  const [loadingMapSearch, setLoadingMapSearch] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const userCategories = useMemo(
    () =>
      Array.from(
        new Set(
          (dataset.touristSpots ?? [])
            .map((s) => s.category.trim())
            .filter(Boolean)
        )
      ),
    [dataset.touristSpots]
  );

  const selectedCityInfo = useMemo(() => {
    if (!destinationId || destinationId === '__new_city__') {
      const city = CITIES_REFERENCE.find((c) => c.id === newCityId);
      return { name: city?.name ?? '', coords: city?.coords };
    }
    const dest = dataset.destinations.find((d) => d.id === destinationId);
    return { name: dest?.name ?? '', coords: dest?.coords };
  }, [destinationId, newCityId, dataset.destinations]);

  const selectedCityName = selectedCityInfo.name;

  useEffect(() => {
    const q = name.trim();
    if (!open || q.length < 1) {
      setLiveMapSuggestions([]);
      setLoadingMapSearch(false);
      return;
    }

    const controller = new AbortController();
    setLoadingMapSearch(true);
    const timer = setTimeout(async () => {
      try {
        const results = await fetchMapSpotSuggestions(
          q,
          selectedCityName,
          selectedCityInfo.coords,
          controller.signal
        );
        setLiveMapSuggestions(results);
      } catch {
        // Silent fallback when aborted or offline
      } finally {
        setLoadingMapSearch(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, name, selectedCityName, selectedCityInfo.coords]);

  useEffect(() => {
    if (defaultTripId) {
      setTripId(defaultTripId);
      const t = dataset.trips.find((item) => item.id === defaultTripId);
      if (t) setVisitedAt(t.startDate);
    } else if (!tripId && dataset.trips[0]) {
      setTripId(dataset.trips[0].id);
    }
  }, [defaultTripId, dataset.trips, tripId]);

  useEffect(() => {
    if (defaultDestinationId) {
      setDestinationId(defaultDestinationId);
    } else if ((!destinationId || destinationId === '__new_city__') && dataset.destinations[0]) {
      setDestinationId(dataset.destinations[0].id);
    }
  }, [defaultDestinationId, dataset.destinations, destinationId]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    const compressed = await compressImagesToDataUrls(files);
    setPhotoDataUrls((prev) => [...prev, ...compressed]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const pickingNewCity = !destinationId || destinationId === '__new_city__';

    addTouristSpot({
      tripId: tripId || undefined,
      destinationId: pickingNewCity ? undefined : destinationId,
      cityId: pickingNewCity ? newCityId : undefined,
      coords: pickedCoords,
      name,
      category: category.trim() || 'Spot',
      visitedAt,
      rating,
      reviewNote,
      momentType,
      photoDataUrls,
    });

    setName('');
    setCategory('');
    setPickedCoords(undefined);
    setLiveMapSuggestions([]);
    setReviewNote('');
    setPhotoDataUrls([]);
    setMomentType('standard');
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="add-spot-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="w-full"
    >
      <div className="glass-panel-glow w-full rounded-3xl p-6 text-slate-100 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-teal-400/20 pb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-teal-300">
              Linked to Journey Timeline &amp; 3D Globe
            </p>
            <h1 id="add-spot-title" className="font-display mt-1 text-2xl font-bold text-white">
              Log a Tourist Spot
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:border-teal-400/40 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {dataset.trips.length > 0 && (
            <label className="block text-xs text-slate-300">
              <span className="mb-1.5 block font-medium text-white">Linked Journey / Trip</span>
              <select
                value={tripId}
                onChange={(e) => setTripId(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white outline-none focus:border-teal-400"
              >
                {dataset.trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.startDate} → {t.endDate})
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs text-slate-300">
              <span className="mb-1.5 block font-medium text-white">City / Destination</span>
              <select
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white outline-none focus:border-teal-400"
              >
                {dataset.destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.countryIso2})
                  </option>
                ))}
                <option value="__new_city__">+ Pick another city...</option>
              </select>
            </label>

            {destinationId === '__new_city__' || dataset.destinations.length === 0 ? (
              <CountryCitySelector
                label="Choose City (Country -> City)"
                selectedCityId={newCityId}
                onSelectCity={(city) => setNewCityId(city.id)}
              />
            ) : (
              <label className="block text-xs text-slate-300">
                <span className="mb-1.5 block font-medium text-white">Visit Date</span>
                <input
                  type="date"
                  required
                  value={visitedAt}
                  onChange={(e) => setVisitedAt(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white outline-none focus:border-teal-400"
                />
              </label>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="relative block text-xs text-slate-300">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="spot-name-input" className="font-medium text-white">
                  Tourist Place / Spot Name
                </label>
                <a
                  href={buildGoogleMapsSearchUrl(name || 'tourist places', selectedCityName)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 hover:underline"
                >
                  <span>Search Google Maps</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="flex items-center rounded-xl border border-white/15 bg-[#070d1f] px-3 focus-within:border-teal-400">
                <MapPin className="h-4 w-4 shrink-0 text-teal-300" />
                <input
                  id="spot-name-input"
                  type="text"
                  required
                  autoComplete="off"
                  placeholder="Type a place to see map suggestions..."
                  value={name}
                  onFocus={() => setDropdownOpen(true)}
                  onBlur={() => setDropdownOpen(false)}
                  onChange={(e) => {
                    setName(e.target.value);
                    setPickedCoords(undefined);
                    setDropdownOpen(true);
                  }}
                  className="w-full bg-transparent px-2.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none"
                />
              </div>

              {dropdownOpen && name.trim().length >= 1 && (liveMapSuggestions.length > 0 || loadingMapSearch) && (
                <div className="glass-panel-glow absolute left-0 right-0 top-full z-30 mt-1.5 max-h-56 overflow-y-auto rounded-2xl border border-teal-400/35 p-1.5 shadow-2xl">
                  <div className="flex items-center justify-between px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-teal-300">
                    <span className="inline-flex items-center gap-1">
                      <Search className="h-3 w-3" />
                      <span>
                        Map Results in {selectedCityName || 'Area'}
                      </span>
                    </span>
                    {loadingMapSearch && <span className="text-slate-400">Searching maps...</span>}
                  </div>
                  {liveMapSuggestions.map((s, idx) => (
                    <button
                      key={`${s.name}-${idx}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setName(s.name);
                        setPickedCoords(s.coords);
                        setDropdownOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs text-slate-200 transition hover:bg-teal-400/15 cursor-pointer"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-300" />
                        <span className="truncate font-medium text-white">{s.name}</span>
                      </span>
                      {s.subtitle && (
                        <span className="max-w-[40%] truncate text-[10px] text-slate-400">
                          {s.subtitle}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <label className="block text-xs text-slate-300">
              <span className="mb-1.5 block font-medium text-white">Category</span>
              <input
                type="text"
                required
                list="nomad-user-spot-categories"
                placeholder="Type category (e.g. Hotel, Beach, Cafe...)"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-400"
              />
              <datalist id="nomad-user-spot-categories">
                {userCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
          </div>

          {/* Special Moment Tag (unlocks Sunrise, Sunset, Midnight badges!) */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-white">
              Sky / Moment Tag (Unlocks Sunrise & Sunset Badges)
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { id: 'standard', label: 'Daytime', icon: Sun, activeCls: 'border-cyan-400 bg-cyan-400/15 text-cyan-200' },
                  { id: 'sunrise', label: 'Sunrise', icon: Sunrise, activeCls: 'border-amber-300 bg-amber-400/15 text-amber-200' },
                  { id: 'sunset', label: 'Sunset', icon: Sunset, activeCls: 'border-rose-400 bg-rose-400/15 text-rose-200' },
                  { id: 'night', label: 'Night Sky', icon: Moon, activeCls: 'border-violet-400 bg-violet-400/15 text-violet-200' },
                ] as const
              ).map(({ id, label, icon: Icon, activeCls }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setMomentType(id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    momentType === id
                      ? activeCls
                      : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Star Rating */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5">
            <span className="text-xs font-medium text-slate-200">Your Rating</span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className="p-0.5 transition hover:scale-110"
                >
                  <Star
                    className={`h-5 w-5 ${
                      star <= rating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-600'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <label className="block text-xs text-slate-300">
            <span className="mb-1.5 block font-medium text-white">
              Note, Review or Memory
            </span>
            <textarea
              rows={3}
              placeholder="What made this spot memorable? Tips, feelings, or stories..."
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:border-teal-400"
            />
          </label>

          {/* Optional Photos Now (Can also add photos later anytime!) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-white">
                Pictures (Optional — you can also add photos later anytime)
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-teal-400/35 bg-teal-400/10 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:bg-teal-400/20">
                <Camera className="h-3.5 w-3.5" />
                <span>Add Pictures</span>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handlePhotoPick}
                  className="sr-only"
                />
              </label>
            </div>

            {photoDataUrls.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {photoDataUrls.map((url, idx) => (
                  <div key={idx} className="relative h-16 w-16 overflow-hidden rounded-xl border border-white/15">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`Spot preview ${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoDataUrls((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove photo"
                      className="absolute right-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-300 via-cyan-400 to-blue-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-[0_0_24px_rgba(45,212,191,0.35)] transition hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              <span>Save Tourist Spot</span>
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
