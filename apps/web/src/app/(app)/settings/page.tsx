'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  TRAVEL_PERSONALITIES,
  type TravelPersonalityId,
  type Visibility,
} from '@nomad/core';
import exifr from 'exifr';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  LogIn,
  LogOut,
  Shield,
  Sparkles,
  Trash2,
  User,
  UserPlus,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { normalizePublicHandle } from '@/lib/auth';
import { compressImagesToDataUrls } from '@/lib/imageUtils';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { HomeBaseSelector } from '@/components/ui/HomeBaseSelector';

export default function SettingsPage() {
  const router = useRouter();
  const {
    isAuthenticated,
    session,
    dataset,
    personality,
    importJobs,
    updateProfile,
    updateSocialProfile,
    updateIdentity,
    logoutAccount,
    importGoogleTimeline,
    importCsv,
    importPhotoExif,
    resolveImportConflict,
    exportAllDataJson,
    deleteAllUserData,
  } = useNomad();

  const [travelerName, setTravelerName] = useState(
    dataset.profile.travelerName ?? dataset.profile.displayName
  );
  const [publicHandle, setPublicHandle] = useState(dataset.socialProfile.username);
  const [bio, setBio] = useState(dataset.socialProfile.bio);
  const [personalityChoice, setPersonalityChoice] = useState<TravelPersonalityId | 'auto'>(
    dataset.profile.customTravelPersonality ?? 'auto'
  );
  const [homeMaskKm, setHomeMaskKm] = useState(dataset.profile.homeMaskRadiusKm);
  const [importConsent, setImportConsent] = useState(false);
  const [photoConsent, setPhotoConsent] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setTravelerName(dataset.profile.travelerName ?? dataset.profile.displayName);
    setPublicHandle(dataset.socialProfile.username);
    setBio(dataset.socialProfile.bio);
    setPersonalityChoice(dataset.profile.customTravelPersonality ?? 'auto');
    setHomeMaskKm(dataset.profile.homeMaskRadiusKm);
  }, [
    dataset.profile.userId,
    dataset.profile.travelerName,
    dataset.profile.displayName,
    dataset.profile.customTravelPersonality,
    dataset.socialProfile.username,
    dataset.socialProfile.bio,
    dataset.profile.homeMaskRadiusKm,
  ]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setFeedbackError(null);

    const identityRes = updateIdentity({
      travelerName,
      publicHandle,
    });
    if (!identityRes.ok) {
      setFeedbackError(identityRes.error ?? 'Unable to update identity.');
      return;
    }

    updateProfile({
      homeMaskRadiusKm: homeMaskKm,
      customTravelPersonality: personalityChoice === 'auto' ? undefined : personalityChoice,
      ...(personalityChoice !== 'auto' ? { travelPersonality: personalityChoice } : {}),
    });
    updateSocialProfile({
      bio,
    });
    setFeedback('Profile settings, travel personality, and privacy preferences saved.');
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const [compressed] = await compressImagesToDataUrls([file], 360, 0.82);
    if (compressed) {
      updateProfile({ avatarUrl: compressed });
      setFeedback('Profile picture updated.');
    }
    e.target.value = '';
  };

  const handleLogout = async () => {
    await logoutAccount();
    router.push('/login');
  };

  const handleTimelineUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!importConsent) {
      setFeedback('Please confirm explicit import consent first.');
      return;
    }
    try {
      const text = await file.text();
      const res = importGoogleTimeline(text, true);
      setFeedback(
        `Imported ${res.journeys.length} journeys (${res.duplicatesSkipped} duplicates skipped, ${res.conflicts.length} conflicts flagged).`
      );
    } catch {
      setFeedback('Invalid Google Maps Timeline JSON file.');
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!importConsent) {
      setFeedback('Please confirm explicit import consent first.');
      return;
    }
    try {
      const text = await file.text();
      const res = importCsv(text, true);
      setFeedback(`Imported ${res.journeys.length} journeys from CSV (${res.duplicatesSkipped} duplicates skipped).`);
    } catch {
      setFeedback('Failed to parse CSV file.');
    }
  };

  const handlePhotoExif = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    if (!photoConsent) {
      setFeedback('Please grant local photo EXIF metadata consent first.');
      return;
    }
    const items = [];
    for (const f of files) {
      try {
        const gps = await exifr.gps(f);
        const meta = await exifr.parse(f, ['DateTimeOriginal']);
        if (gps && typeof gps.latitude === 'number' && typeof gps.longitude === 'number') {
          items.push({
            fileName: f.name,
            lat: gps.latitude,
            lng: gps.longitude,
            takenAt: meta?.DateTimeOriginal
              ? new Date(meta.DateTimeOriginal).toISOString()
              : undefined,
          });
        }
      } catch {
        // Skip image without GPS
      }
    }
    const added = importPhotoExif(items, true);
    setFeedback(`Extracted ${added} geotagged photo location(s) locally in-browser.`);
  };

  const handleDownloadExport = () => {
    const json = exportAllDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nomad-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-telemetry text-xs uppercase tracking-[0.24em] text-cyan-400">
            Identity, Imports & Security
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-white">
            Profile & Settings
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAuthenticated && session ? (
            <>
              <span className="rounded-xl border border-teal-400/25 bg-teal-400/10 px-3 py-2 text-xs text-teal-100">
                Signed in as <strong>@{session.publicHandle}</strong>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log Out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-400/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-400/20"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Log In</span>
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-300 to-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:brightness-110"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Create Account</span>
              </Link>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-cyan-400/35 bg-cyan-400/10 px-4 py-3 text-xs text-cyan-100">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-300" />
          <span>{feedback}</span>
        </div>
      )}

      {feedbackError && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
          <span>{feedbackError}</span>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Profile & Home Location Masking */}
        <GlassPanel className="p-6 lg:col-span-6">
          <div className="mb-4 flex items-center gap-2">
            <User className="h-5 w-5 text-cyan-300" />
            <h2 className="font-display text-lg font-bold text-white">
              Explorer Profile & Home Protection
            </h2>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            {/* Profile Picture Uploader */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <div className="flex items-center gap-3">
                {dataset.profile.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={dataset.profile.avatarUrl}
                    alt={travelerName || 'Profile picture'}
                    className="h-14 w-14 rounded-full object-cover ring-2 ring-cyan-400/50"
                  />
                ) : (
                  <span className="font-display flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-rose-500 text-lg font-bold text-white shadow-sm">
                    {(travelerName || dataset.profile.displayName || 'N').charAt(0).toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="text-xs font-semibold text-white">Profile Picture</p>
                  <p className="text-[11px] text-slate-400">
                    Displayed on your profile, sidebar, and friend cards
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-400/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-400/25">
                  <Camera className="h-3.5 w-3.5" />
                  <span>{dataset.profile.avatarUrl ? 'Change' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="sr-only"
                  />
                </label>
                {dataset.profile.avatarUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      updateProfile({ avatarUrl: undefined });
                      setFeedback('Profile picture removed.');
                    }}
                    className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs text-slate-300">
                <span className="mb-1.5 block font-medium text-white">Traveler Name</span>
                <input
                  type="text"
                  required
                  value={travelerName}
                  onChange={(e) => setTravelerName(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white outline-none focus:border-teal-400"
                />
                <span className="mt-1 block text-[10px] text-slate-400">
                  Your personal name inside NOMAD.
                </span>
              </label>
              <label className="block text-xs text-slate-300">
                <span className="mb-1.5 block font-medium text-white">Username</span>
                <div className="flex items-center rounded-xl border border-white/15 bg-[#070d1f] px-3 focus-within:border-cyan-400">
                  <span className="font-mono-telemetry text-sm text-cyan-300">@</span>
                  <input
                    type="text"
                    required
                    value={publicHandle}
                    onChange={(e) => setPublicHandle(normalizePublicHandle(e.target.value))}
                    className="w-full bg-transparent px-1.5 py-2.5 text-sm text-white outline-none"
                  />
                </div>
                <span className="mt-1 block text-[10px] text-slate-400">
                  Can differ from Traveler Name · /u/{publicHandle || 'username'}
                </span>
              </label>
            </div>
            <label className="block text-xs text-slate-300">
              <span className="mb-1.5 block font-medium text-white">Bio</span>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2 text-sm text-white"
              />
            </label>

            <div className="rounded-2xl border border-cyan-400/20 bg-white/[0.03] p-4 text-xs">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="settings-travel-personality" className="flex items-center gap-1.5 font-medium text-white">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Travel Personality</span>
                </label>
                <span className="rounded-full bg-cyan-400/15 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                  Active: {personality.title}
                </span>
              </div>
              <select
                id="settings-travel-personality"
                value={personalityChoice}
                onChange={(e) => {
                  const val = e.target.value as TravelPersonalityId | 'auto';
                  setPersonalityChoice(val);
                  updateProfile({
                    customTravelPersonality: val === 'auto' ? undefined : val,
                    ...(val !== 'auto' ? { travelPersonality: val } : {}),
                  });
                }}
                className="w-full rounded-xl border border-white/15 bg-[#070d1f] px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              >
                <option value="auto">Auto-detect from my travel history</option>
                {Object.values(TRAVEL_PERSONALITIES).map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {tp.title} — {tp.tagline}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] text-slate-400">
                {personalityChoice === 'auto'
                  ? `Automatically matched: ${personality.description}`
                  : TRAVEL_PERSONALITIES[personalityChoice]?.description}
              </p>
            </div>
            <div className="space-y-4">
              <HomeBaseSelector
                selectedCityName={dataset.profile.homeCityName ?? 'London'}
                onSelectCity={(city) => {
                  updateProfile({
                    homeCityName: city.name,
                    homeCoords: city.coords,
                  });
                }}
              />
              <label className="block text-xs text-slate-300">
                <span className="mb-1.5 block font-medium text-white">
                  Home Mask Radius ({homeMaskKm} km)
                </span>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={homeMaskKm}
                  onChange={(e) => setHomeMaskKm(Number(e.target.value))}
                  className="mt-2 w-full accent-cyan-400"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-xs font-semibold text-slate-950"
              >
                Save Profile Settings
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
              <span className="text-xs text-slate-400">Clear travel history &amp; local data</span>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Data</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-xs">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-300" />
                  <span className="text-rose-100">Confirm?</span>
                  <button
                    type="button"
                    onClick={() => {
                      deleteAllUserData();
                      setConfirmDelete(false);
                      setFeedback('All personal travel data cleared.');
                    }}
                    className="rounded-lg bg-rose-500 px-2.5 py-1 font-semibold text-white cursor-pointer"
                  >
                    Clear Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg px-2 py-1 text-slate-300 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </form>
        </GlassPanel>

        {/* Right Column: Privacy Controls + Data Export + Quick Protection Summary */}
        <div className="space-y-6 lg:col-span-6">
          <GlassPanel className="space-y-4 p-6">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-emerald-300" />
              <h2 className="font-display text-lg font-bold text-white">
                Privacy & Visibility Controls
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['private', 'friends', 'public'] as Visibility[]).map((vis) => (
                <button
                  key={vis}
                  type="button"
                  onClick={() => updateSocialProfile({ visibility: vis })}
                  className={`rounded-xl border py-2.5 text-xs font-semibold uppercase transition ${
                    dataset.socialProfile.visibility === vis
                      ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                      : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
                  }`}
                >
                  {vis}
                </button>
              ))}
            </div>

            {dataset.socialProfile.visibility === 'private' ? (
              <div className="rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-4 text-xs text-emerald-200">
                <p className="font-semibold">Private Mode Active</p>
                <p className="mt-1 opacity-90">
                  Your travel universe, countries, cities, distances, Travel Wrapped cards, and historical routes are hidden from everyone. Switch to <strong>Friends</strong> or <strong>Public</strong> above to configure what others can see.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 pt-2 text-xs">
                {(dataset.socialProfile.visibility === 'friends'
                  ? ([
                      ['showCountries', 'Share visited countries count with friends'],
                      ['showCities', 'Share cities visited count with friends'],
                      ['showDistances', 'Share total distance & flight hours with friends'],
                      ['showWrapped', 'Allow friends to view Travel Wrapped cards'],
                    ] as const)
                  : ([
                      ['showCountries', 'Share visited countries count on public profile'],
                      ['showCities', 'Share cities visited count on public profile'],
                      ['showDistances', 'Share total distance & flight hours publicly'],
                      ['showWrapped', 'Allow sharing Travel Wrapped cards publicly'],
                      ['showExactRoutes', 'Expose precise historical routes publicly (Not recommended)'],
                    ] as const)
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-3.5 py-2.5"
                  >
                    <span className={key === 'showExactRoutes' ? 'text-amber-300' : 'text-slate-200'}>
                      {label}
                    </span>
                    <input
                      type="checkbox"
                      checked={dataset.socialProfile[key]}
                      onChange={(e) => updateSocialProfile({ [key]: e.target.checked })}
                      className="accent-cyan-400"
                    />
                  </label>
                ))}
              </div>
            )}
          </GlassPanel>

          <GlassPanel className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-white">
                Data Export
              </h2>
              <p className="text-xs text-slate-400">
                Download your travel universe as portable JSON.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadExport}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-400/10 px-4 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/20"
            >
              <Download className="h-4 w-4" />
              <span>Export Full JSON</span>
            </button>
          </GlassPanel>
        </div>
      </div>

      {/* Data Management, Imports & Conflict Resolution */}
      <GlassPanel className="space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-cyan-300" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Data Import & Reconciliation Hub
              </h2>
              <p className="text-xs text-slate-400">
                Explicit consent required before parsing timeline exports or photo EXIF coordinates
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 rounded-xl border border-emerald-400/25 bg-emerald-400/10 p-3.5 text-xs text-emerald-200">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={importConsent}
              onChange={(e) => setImportConsent(e.target.checked)}
              className="accent-emerald-400"
            />
            <span>Consent to parse Google Maps Timeline JSON / CSV files</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={photoConsent}
              onChange={(e) => setPhotoConsent(e.target.checked)}
              className="accent-emerald-400"
            />
            <span>Consent to read photo EXIF GPS locally in-browser</span>
          </label>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-cyan-400/35 bg-cyan-400/5 p-5 text-center transition hover:bg-cyan-400/10">
            <FileJson className="h-6 w-6 text-cyan-300" />
            <span className="text-xs font-semibold text-white">Import Google Timeline JSON</span>
            <input type="file" accept=".json" onChange={handleTimelineUpload} className="sr-only" />
          </label>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-blue-400/35 bg-blue-400/5 p-5 text-center transition hover:bg-blue-400/10">
            <FileSpreadsheet className="h-6 w-6 text-blue-300" />
            <span className="text-xs font-semibold text-white">Import Travel CSV</span>
            <input type="file" accept=".csv" onChange={handleCsvUpload} className="sr-only" />
          </label>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-violet-400/35 bg-violet-400/5 p-5 text-center transition hover:bg-violet-400/10">
            <Camera className="h-6 w-6 text-violet-300" />
            <span className="text-xs font-semibold text-white">Extract Photo EXIF GPS</span>
            <input type="file" multiple accept="image/*" onChange={handlePhotoExif} className="sr-only" />
          </label>
        </div>

        {/* Import Job & Conflict Reconciliation History */}
        {importJobs.length > 0 && (
          <div className="space-y-3 border-t border-white/10 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Recent Import Jobs
            </h3>
            {importJobs.map((job) => (
              <div
                key={job.id}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-white">
                    {job.sourceType} · {job.recordsParsed} parsed · {job.duplicatesSkipped} duplicates skipped
                  </span>
                  <span className="rounded-full bg-cyan-400/15 px-2 py-0.5 text-[10px] uppercase text-cyan-300">
                    {job.status}
                  </span>
                </div>
                {job.conflicts.map((c) => (
                  <div
                    key={c.id}
                    className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-2"
                  >
                    <span className="text-amber-100">{c.summary}</span>
                    {c.resolution ? (
                      <span className="text-[10px] uppercase text-emerald-300">
                        Resolved: {c.resolution}
                      </span>
                    ) : (
                      <div className="flex gap-1.5">
                        {(['skip', 'merge', 'keep_both'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => resolveImportConflict(job.id, c.id, r)}
                            className="rounded border border-white/20 px-2 py-0.5 text-[10px] uppercase text-white hover:bg-white/10"
                          >
                            {r.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </GlassPanel>
    </div>
  );
}
