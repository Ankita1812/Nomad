'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CITIES_REFERENCE } from '@nomad/core';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe2,
  Lock,
  Mail,
  User,
  Wand2,
  XCircle,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import {
  getPasswordStrength,
  normalizePublicHandle,
  suggestHandleFromName,
  validatePublicHandle,
} from '@/lib/auth';
import { isFirebaseConfigured } from '@/lib/firebase';
import { isUsernameAvailableInFirestore } from '@/lib/firebaseStore';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { HomeBaseSelector } from '@/components/ui/HomeBaseSelector';
import { AppleLogo, GoogleLogo } from '@/components/ui/OAuthBrandIcons';

export default function SignUpPage() {
  const router = useRouter();
  const {
    ready,
    isAuthenticated,
    session,
    registerAccount,
    signInWithGooglePopup,
    checkHandleAvailability,
  } = useNomad();

  const [travelerName, setTravelerName] = useState('');
  const [publicHandle, setPublicHandle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [homeCityId, setHomeCityId] = useState(() => {
    const london = CITIES_REFERENCE.find((c) => c.name === 'London');
    return london?.id ?? CITIES_REFERENCE[0]?.id ?? 'city-lon';
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<string | null>(null);
  const [oauthNotice, setOauthNotice] = useState<string | null>(null);

  const normalizedHandle = useMemo(() => normalizePublicHandle(publicHandle), [publicHandle]);
  const handleFormatError = useMemo(
    () => (normalizedHandle ? validatePublicHandle(normalizedHandle) : null),
    [normalizedHandle]
  );
  const [remoteHandleAvailable, setRemoteHandleAvailable] = useState<boolean | null>(null);
  const localHandleAvailable = useMemo(() => {
    if (!normalizedHandle || handleFormatError) return null;
    return checkHandleAvailability(normalizedHandle);
  }, [normalizedHandle, handleFormatError, checkHandleAvailability]);

  useEffect(() => {
    if (!normalizedHandle || handleFormatError || !isFirebaseConfigured()) {
      setRemoteHandleAvailable(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const avail = await isUsernameAvailableInFirestore(normalizedHandle);
      if (!cancelled) setRemoteHandleAvailable(avail);
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [normalizedHandle, handleFormatError]);

  const handleAvailable =
    remoteHandleAvailable !== null ? remoteHandleAvailable : localHandleAvailable;

  const passwordStrength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword;

  const handleSuggestHandle = () => {
    const suggested = suggestHandleFromName(travelerName || 'explorer');
    setPublicHandle(suggested);
    if (errorField === 'publicHandle') {
      setError(null);
      setErrorField(null);
    }
  };

  const handleOAuth = async (provider: 'google' | 'apple') => {
    setError(null);
    setErrorField(null);

    if (provider === 'google' && isFirebaseConfigured()) {
      setSubmitting(true);
      try {
        const res = await signInWithGooglePopup(homeCityId);
        if (!res.ok) {
          setError(res.error ?? 'Unable to sign in with Google.');
          return;
        }
        router.push(res.isNewAccount ? '/onboarding?stage=processing' : '/universe');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    router.push(`/oauth/${provider}?mode=signup&homeCityId=${encodeURIComponent(homeCityId)}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorField(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your confirmation password.');
      setErrorField('confirmPassword');
      return;
    }

    setSubmitting(true);
    try {
      const res = await verifyEmailServerAndLocal();
      if (!res.ok) {
        setError(res.error ?? 'Unable to verify email.');
        setErrorField('email');
        return;
      }

      const regRes = await registerAccount({
        travelerName,
        publicHandle: normalizedHandle,
        email,
        password,
        homeCityId,
        authProvider: 'email',
      });

      if (!regRes.ok) {
        setError(regRes.error ?? 'Unable to create your account.');
        setErrorField(regRes.field ?? null);
        return;
      }

      router.push('/onboarding?stage=processing');
    } finally {
      setSubmitting(false);
    }
  };

  async function verifyEmailServerAndLocal(): Promise<{ ok: boolean; error?: string }> {
    try {
      const resp = await fetch('/api/v1/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, provider: 'email' }),
      });
      const json = (await resp.json()) as { ok: boolean; error?: string };
      return json;
    } catch {
      return { ok: true };
    }
  }

  return (
    <div className="flex min-h-dvh flex-col justify-center px-4 py-3 sm:px-6">
      {/* Compact Header */}
      <header className="mx-auto flex w-full max-w-xl items-center justify-between pb-3">
        <Link href="/onboarding" className="group inline-flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-teal-400/45 bg-gradient-to-br from-teal-400/20 to-cyan-400/15">
            <Globe2 className="h-4 w-4 text-teal-300 transition-transform duration-500 group-hover:rotate-45" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-base font-bold tracking-[0.2em] text-white">
              NOMAD
            </span>
            <span className="hidden text-[10px] uppercase tracking-[0.2em] text-teal-300/85 sm:inline">
              Travel Universe
            </span>
          </div>
        </Link>
        <Link href="/login" className="text-xs font-medium text-cyan-300 hover:underline">
          Already have an account? Log In →
        </Link>
      </header>

      <div className="mx-auto w-full max-w-xl">
        <div>
          {ready && isAuthenticated && session && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/35 bg-cyan-400/10 px-3.5 py-2 text-xs text-cyan-100">
              <span>
                Signed in as <strong>@{session.publicHandle}</strong>
              </span>
              <Link
                href="/universe"
                className="inline-flex items-center gap-1 rounded-lg bg-cyan-400 px-2.5 py-1 font-semibold text-slate-950 transition hover:brightness-110"
              >
                <span>Go to My Universe</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          )}

          <GlassPanel glow className="space-y-3.5 p-5 sm:p-6">
            <div>
              <h1 className="font-display text-xl font-bold text-white">
                Create Your Account
              </h1>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3" noValidate>
              {/* Identity Fields: Traveler Name & Username */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs text-slate-300">
                  <span className="mb-1 block font-medium text-white">
                    Traveler Name <span className="text-rose-400">*</span>
                  </span>
                  <div
                    className={`flex items-center rounded-xl border bg-[#070d1f] px-3 transition ${
                      errorField === 'travelerName'
                        ? 'border-rose-400'
                        : 'border-white/15 focus-within:border-teal-400'
                    }`}
                  >
                    <User className="h-3.5 w-3.5 shrink-0 text-teal-300" />
                    <input
                      type="text"
                      name="travelerName"
                      autoComplete="name"
                      required
                      placeholder="Enter your full name"
                      value={travelerName}
                      onChange={(e) => {
                        setTravelerName(e.target.value);
                        if (errorField === 'travelerName') {
                          setError(null);
                          setErrorField(null);
                        }
                      }}
                      className="w-full bg-transparent px-2 py-2 text-sm text-white placeholder:text-slate-500 outline-none"
                    />
                  </div>
                </label>

                <div className="block text-xs text-slate-300">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label htmlFor="signup-public-handle" className="font-medium text-white">
                      Username <span className="text-rose-400">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleSuggestHandle}
                      className="inline-flex items-center gap-1 rounded-md border border-cyan-400/25 bg-cyan-400/10 px-1.5 py-0.5 text-[10px] font-medium text-cyan-200 transition hover:bg-cyan-400/20"
                    >
                      <Wand2 className="h-2.5 w-2.5" />
                      <span>Suggest</span>
                    </button>
                  </div>
                  <div
                    className={`flex items-center rounded-xl border bg-[#070d1f] px-3 transition ${
                      errorField === 'publicHandle' || handleFormatError || handleAvailable === false
                        ? 'border-rose-400'
                        : handleAvailable === true
                        ? 'border-emerald-400/60'
                        : 'border-white/15 focus-within:border-cyan-400'
                    }`}
                  >
                    <span className="font-mono-telemetry text-xs text-cyan-300">@</span>
                    <input
                      id="signup-public-handle"
                      type="text"
                      name="publicHandle"
                      autoComplete="username"
                      required
                      placeholder="Choose a username"
                      value={publicHandle}
                      onChange={(e) => {
                        setPublicHandle(normalizePublicHandle(e.target.value));
                        if (errorField === 'publicHandle') {
                          setError(null);
                          setErrorField(null);
                        }
                      }}
                      className="w-full bg-transparent px-1.5 py-2 text-sm text-white placeholder:text-slate-500 outline-none"
                    />
                    {handleAvailable === true && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                    {(handleFormatError || handleAvailable === false) && (
                      <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                    )}
                  </div>
                  {(handleFormatError || handleAvailable === false || handleAvailable === true) && (
                    <div className="mt-1 flex items-center justify-between gap-2 text-[10px]">
                      {handleFormatError ? (
                        <span className="text-rose-300">{handleFormatError}</span>
                      ) : handleAvailable === false ? (
                        <span className="text-rose-300">
                          @{normalizedHandle} is already taken.
                        </span>
                      ) : (
                        <span className="text-emerald-300">
                          @{normalizedHandle} is available
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Email */}
              <label className="block text-xs text-slate-300">
                <span className="mb-1 block font-medium text-white">
                  Email Address <span className="text-rose-400">*</span>
                </span>
                <div
                  className={`flex items-center rounded-xl border bg-[#070d1f] px-3 transition ${
                    errorField === 'email'
                      ? 'border-rose-400'
                      : 'border-white/15 focus-within:border-teal-400'
                  }`}
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    placeholder="Enter your email address"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorField === 'email') {
                        setError(null);
                        setErrorField(null);
                      }
                    }}
                    className="w-full bg-transparent px-2 py-2 text-sm text-white placeholder:text-slate-500 outline-none"
                  />
                </div>
              </label>

              {/* Password & Confirm Password */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="block text-xs text-slate-300">
                  <label htmlFor="signup-password" className="mb-1 block font-medium text-white">
                    Password <span className="text-rose-400">*</span>
                  </label>
                  <div
                    className={`flex items-center rounded-xl border bg-[#070d1f] px-3 transition ${
                      errorField === 'password'
                        ? 'border-rose-400'
                        : 'border-white/15 focus-within:border-teal-400'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <input
                      id="signup-password"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      placeholder="At least 8 characters"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorField === 'password') {
                          setError(null);
                          setErrorField(null);
                        }
                      }}
                      className="w-full bg-transparent px-2 py-2 text-sm text-white placeholder:text-slate-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="p-0.5 text-slate-400 transition hover:text-white"
                    >
                      {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>

                  {password.length > 0 && (
                    <div className="mt-1 flex items-center gap-2">
                      <div className="grid flex-1 grid-cols-3 gap-1">
                        {[1, 2, 3].map((level) => (
                          <div
                            key={level}
                            className={`h-1 rounded-full transition ${
                              passwordStrength.score >= level
                                ? passwordStrength.score === 1
                                  ? 'bg-rose-400'
                                  : passwordStrength.score === 2
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-400'
                                : 'bg-white/10'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-[10px] font-medium text-slate-300">
                        {passwordStrength.label}
                      </span>
                    </div>
                  )}
                </div>

                <div className="block text-xs text-slate-300">
                  <label
                    htmlFor="signup-confirm-password"
                    className="mb-1 block font-medium text-white"
                  >
                    Confirm Password <span className="text-rose-400">*</span>
                  </label>
                  <div
                    className={`flex items-center rounded-xl border bg-[#070d1f] px-3 transition ${
                      errorField === 'confirmPassword' || passwordsMismatch
                        ? 'border-rose-400'
                        : passwordsMatch
                        ? 'border-emerald-400/60'
                        : 'border-white/15 focus-within:border-teal-400'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <input
                      id="signup-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      name="confirmPassword"
                      autoComplete="new-password"
                      required
                      placeholder="Re-enter password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (errorField === 'confirmPassword') {
                          setError(null);
                          setErrorField(null);
                        }
                      }}
                      className="w-full bg-transparent px-2 py-2 text-sm text-white placeholder:text-slate-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="p-0.5 text-slate-400 transition hover:text-white"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  {passwordsMismatch && (
                    <span className="mt-1 block text-[10px] text-rose-300">
                      Passwords do not match.
                    </span>
                  )}
                  {passwordsMatch && (
                    <span className="mt-1 block text-[10px] text-emerald-300">
                      Passwords match.
                    </span>
                  )}
                </div>
              </div>

              {/* Home Base (Country -> City) */}
              <HomeBaseSelector
                selectedCityId={homeCityId}
                onSelectCity={(city) => setHomeCityId(city.id)}
              />

              {error && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
                >
                  <span>{error}</span>
                  {errorField === 'email' && error.toLowerCase().includes('already exists') && (
                    <Link href="/login" className="font-semibold text-white underline">
                      Log In →
                    </Link>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-300 via-cyan-400 to-blue-500 py-2.5 text-sm font-bold text-slate-950 shadow-[0_0_24px_rgba(45,212,191,0.3)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>{submitting ? 'Creating Account...' : 'Create Account & Launch Universe'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Optional OAuth Section */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <div className="h-px flex-1 bg-white/10" />
                <span>or continue with</span>
                <div className="h-px flex-1 bg-white/10" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleOAuth('google')}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-white transition hover:border-teal-300/50 hover:bg-white/10"
                >
                  <GoogleLogo />
                  <span>Google</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOAuth('apple')}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-white transition hover:border-cyan-300/50 hover:bg-white/10"
                >
                  <AppleLogo />
                  <span>Apple</span>
                </button>
              </div>

              {oauthNotice && (
                <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-[11px] text-amber-100">
                  {oauthNotice}
                </p>
              )}
            </div>
          </GlassPanel>
        </div>
      </div>
    </div>
  );
}
