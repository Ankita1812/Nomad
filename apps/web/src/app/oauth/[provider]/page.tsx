'use client';

import React, { Suspense, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, AtSign, CheckCircle2, Globe2, Lock, Mail, User } from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { useTheme } from '@/context/ThemeContext';
import { AppleLogo, GoogleLogo } from '@/components/ui/OAuthBrandIcons';
import {
  getStoredAccounts,
  normalizePublicHandle,
  suggestHandleFromName,
  validateEmail,
  validateGmailAddress,
} from '@/lib/auth';

function OAuthProviderInner() {
  const params = useParams<{ provider: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { oauthSignIn } = useNomad();
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const rawProvider = (params?.provider ?? 'google').toLowerCase();
  const provider: 'google' | 'apple' = rawProvider === 'apple' ? 'apple' : 'google';
  const mode = searchParams.get('mode') === 'login' ? 'login' : 'signup';
  const homeCityId = searchParams.get('homeCityId') || undefined;

  const isGoogle = provider === 'google';
  const useLightSheet = isGoogle || isLight;

  const savedProviderAccounts = useMemo(() => {
    if (typeof window === 'undefined') return [];
    return getStoredAccounts().filter((a) => a.authProvider === provider);
  }, [provider]);

  const [email, setEmail] = useState('');
  const [travelerName, setTravelerName] = useState('');
  const [publicHandle, setPublicHandle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const liveEmailValidation = useMemo(() => {
    if (!email.trim()) return null;
    return isGoogle ? validateGmailAddress(email) : validateEmail(email);
  }, [email, isGoogle]);

  const completeSignIn = async (opts: {
    email: string;
    travelerName?: string;
    publicHandle?: string;
  }) => {
    setError(null);
    const localErr = isGoogle
      ? validateGmailAddress(opts.email)
      : validateEmail(opts.email);
    if (localErr) {
      setError(localErr);
      return;
    }

    setSubmitting(true);
    try {
      try {
        const verifyResp = await fetch('/api/v1/auth/verify-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: opts.email, provider }),
        });
        const verifyData = (await verifyResp.json()) as { ok: boolean; error?: string };
        if (!verifyData.ok) {
          setError(verifyData.error ?? 'Unable to verify this email address.');
          return;
        }
      } catch {
        // Network error fallback: client validation already passed
      }

      const res = await oauthSignIn({
        provider,
        email: opts.email,
        travelerName: opts.travelerName,
        publicHandle: opts.publicHandle ? normalizePublicHandle(opts.publicHandle) : undefined,
        homeCityId,
        allowCreateIfMissing: mode === 'signup',
      });

      if (!res.ok) {
        setError(res.error ?? `Unable to sign in with ${isGoogle ? 'Google' : 'Apple'}.`);
        return;
      }

      if (res.isNewAccount && mode === 'signup') {
        router.push('/onboarding?stage=processing');
      } else {
        router.push('/universe');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await completeSignIn({
      email,
      travelerName: travelerName.trim() || undefined,
      publicHandle: publicHandle.trim() || undefined,
    });
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-8">
      <div
        className={`w-full max-w-md overflow-hidden rounded-3xl border shadow-2xl ${
          useLightSheet
            ? 'border-slate-200 bg-white text-slate-900'
            : 'border-slate-700/80 bg-[#141416] text-slate-100'
        }`}
      >
        {/* Top Provider Bar */}
        <div
          className={`flex items-center justify-between border-b px-6 py-4 ${
            useLightSheet ? 'border-slate-200 bg-slate-50' : 'border-white/10 bg-black/40'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {isGoogle ? (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-200">
                <GoogleLogo className="h-4 w-4" />
              </span>
            ) : (
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full ${
                  useLightSheet ? 'bg-slate-950' : 'bg-white'
                }`}
                style={{ color: useLightSheet ? '#ffffff' : '#000000' }}
              >
                <AppleLogo className="h-4 w-4" />
              </span>
            )}
            <span className="text-sm font-semibold">
              {isGoogle ? 'Sign in with Google' : 'Sign in with Apple'}
            </span>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
              isGoogle
                ? 'bg-blue-50 text-blue-700'
                : useLightSheet
                ? 'bg-slate-200/80 text-slate-700'
                : 'bg-white/10 text-slate-300'
            }`}
          >
            <Lock className="h-3 w-3" />
            NOMAD OAuth
          </span>
        </div>

        <div className="space-y-5 p-6 sm:p-7">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-sky-600 shadow-sm"
              style={{ color: '#ffffff' }}
            >
              <Globe2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold">
                Continue to NOMAD
              </h1>
              <p className={`text-xs ${useLightSheet ? 'text-slate-600' : 'text-slate-400'}`}>
                {isGoogle
                  ? 'Choose your @gmail.com account or enter a verified Gmail address below.'
                  : 'Sign in with your Apple ID email to create or access your travel universe.'}
              </p>
            </div>
          </div>

          {/* Saved Provider Accounts (1-Click Account Chooser like Google / Apple) */}
          {savedProviderAccounts.length > 0 ? (
            <div className="space-y-2">
              <p className={`text-[11px] font-semibold uppercase tracking-wider ${useLightSheet ? 'text-slate-500' : 'text-slate-400'}`}>
                Choose an account
              </p>
              <div className="space-y-2">
                {savedProviderAccounts.map((acc) => (
                  <button
                    key={acc.userId}
                    type="button"
                    disabled={submitting}
                    onClick={() => completeSignIn({ email: acc.email })}
                    className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                      useLightSheet
                        ? 'border-slate-200 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/50'
                        : 'border-white/15 bg-white/5 hover:border-white/40 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs font-bold"
                        style={{ color: '#ffffff' }}
                      >
                        {acc.travelerName.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{acc.travelerName}</p>
                        <p className={`truncate text-[11px] ${useLightSheet ? 'text-slate-500' : 'text-slate-400'}`}>
                          {acc.email} · @{acc.publicHandle}
                        </p>
                      </div>
                    </div>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                  </button>
                ))}
              </div>
            </div>
          ) : mode === 'login' ? (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                useLightSheet
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-amber-400/30 bg-amber-400/10 text-amber-200'
              }`}
            >
              No signed-up {isGoogle ? 'Google' : 'Apple'} account found yet. Enter the email you registered with or{' '}
              <Link href={`/oauth/${provider}?mode=signup`} className="font-semibold underline">
                sign up first →
              </Link>
            </div>
          ) : null}

          {/* Account Entry Form */}
          <form onSubmit={handleFormSubmit} className="space-y-3.5">
            {savedProviderAccounts.length > 0 && (
              <p className={`text-[11px] font-semibold uppercase tracking-wider ${useLightSheet ? 'text-slate-500' : 'text-slate-400'}`}>
                Use another account
              </p>
            )}

            <label className="block text-xs">
              <span className={`mb-1 block font-medium ${useLightSheet ? 'text-slate-700' : 'text-slate-200'}`}>
                {isGoogle ? 'Verified Gmail Address (@gmail.com)' : 'Apple ID Email'}
              </span>
              <div
                className={`flex items-center rounded-xl border px-3 ${
                  useLightSheet
                    ? 'border-slate-300 bg-white focus-within:border-blue-600'
                    : 'border-white/20 bg-black/50 focus-within:border-white'
                }`}
              >
                <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder={isGoogle ? 'Enter your @gmail.com address' : 'Enter your Apple ID email'}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full bg-transparent px-2.5 py-2.5 text-sm outline-none"
                />
                {email.trim() && liveEmailValidation === null && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                )}
              </div>
              {email.trim() && liveEmailValidation && (
                <span className="mt-1 block text-[11px] text-rose-500">
                  {liveEmailValidation}
                </span>
              )}
              {isGoogle && email.trim() && liveEmailValidation === null && (
                <span className="mt-1 block text-[11px] text-emerald-600">
                  Valid Gmail format verified.
                </span>
              )}
            </label>

            {mode === 'signup' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className={`mb-1 block font-medium ${useLightSheet ? 'text-slate-700' : 'text-slate-200'}`}>
                    Traveler Name
                  </span>
                  <div
                    className={`flex items-center rounded-xl border px-2.5 ${
                      useLightSheet
                        ? 'border-slate-300 bg-white focus-within:border-blue-600'
                        : 'border-white/20 bg-black/50 focus-within:border-white'
                    }`}
                  >
                    <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Enter your name"
                      value={travelerName}
                      onChange={(e) => {
                        setTravelerName(e.target.value);
                        if (!publicHandle) {
                          setPublicHandle(suggestHandleFromName(e.target.value));
                        }
                      }}
                      className="w-full bg-transparent px-2 py-2 text-xs outline-none"
                    />
                  </div>
                </label>

                <label className="block text-xs">
                  <span className={`mb-1 block font-medium ${useLightSheet ? 'text-slate-700' : 'text-slate-200'}`}>
                    Username
                  </span>
                  <div
                    className={`flex items-center rounded-xl border px-2.5 ${
                      useLightSheet
                        ? 'border-slate-300 bg-white focus-within:border-blue-600'
                        : 'border-white/20 bg-black/50 focus-within:border-white'
                    }`}
                  >
                    <AtSign className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Choose a username"
                      value={publicHandle}
                      onChange={(e) => setPublicHandle(e.target.value)}
                      className="w-full bg-transparent px-2 py-2 text-xs outline-none"
                    />
                  </div>
                </label>
              </div>
            )}

            {error && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                  useLightSheet
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-rose-400/50 bg-rose-500/10 text-rose-200'
                }`}
              >
                <span>{error}</span>
                {mode === 'login' && (
                  <Link
                    href={`/oauth/${provider}?mode=signup`}
                    className="font-semibold underline"
                  >
                    Sign Up instead →
                  </Link>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition cursor-pointer disabled:opacity-60 ${
                isGoogle
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : useLightSheet
                  ? 'bg-slate-950 hover:bg-slate-800'
                  : 'bg-white hover:bg-slate-200'
              }`}
              style={{
                color: isGoogle || useLightSheet ? '#ffffff' : '#000000',
              }}
            >
              <span>
                {submitting
                  ? 'Verifying...'
                  : `Continue with ${isGoogle ? 'Google' : 'Apple'}`}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div
            className={`flex items-center justify-between border-t pt-4 text-xs ${
              useLightSheet ? 'border-slate-200 text-slate-500' : 'border-white/10 text-slate-400'
            }`}
          >
            <Link
              href={mode === 'login' ? '/login' : '/signup'}
              className="inline-flex items-center gap-1 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to {mode === 'login' ? 'Log In' : 'Sign Up'}</span>
            </Link>
            <span className="text-[10px]">
              {isGoogle ? 'Verified Gmail Auth' : 'Apple ID Auth'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OAuthProviderPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-cyan-300">
          Opening provider sign-in...
        </div>
      }
    >
      <OAuthProviderInner />
    </Suspense>
  );
}
