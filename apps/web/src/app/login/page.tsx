'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  AtSign,
  Eye,
  EyeOff,
  Globe2,
  Lock,
  LogOut,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';
import { isFirebaseConfigured } from '@/lib/firebase';
import { GlassPanel } from '@/components/ui/GlassPanel';
import { AppleLogo, GoogleLogo } from '@/components/ui/OAuthBrandIcons';

export default function LoginPage() {
  const router = useRouter();
  const {
    ready,
    isAuthenticated,
    session,
    loginAccount,
    signInWithGooglePopup,
    logoutAccount,
  } = useNomad();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<string | null>(null);
  const [oauthNotice, setOauthNotice] = useState<string | null>(null);

  const handleOAuth = async (provider: 'google' | 'apple') => {
    setError(null);
    setErrorField(null);

    if (provider === 'google' && isFirebaseConfigured()) {
      setSubmitting(true);
      try {
        const res = await signInWithGooglePopup();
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

    router.push(`/oauth/${provider}?mode=login`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorField(null);
    setSubmitting(true);

    try {
      const res = await loginAccount({
        identifier,
        password,
      });

      if (!res.ok) {
        setError(res.error ?? 'Unable to log in.');
        setErrorField(res.field ?? null);
        return;
      }

      router.push('/universe');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchAccount = async () => {
    await logoutAccount();
  };

  return (
    <div className="min-h-dvh px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Navigation */}
      <header className="mx-auto flex max-w-5xl items-center justify-between pb-6">
        <Link href="/onboarding" className="group inline-flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-teal-400/45 bg-gradient-to-br from-teal-400/20 to-cyan-400/15 shadow-[0_0_24px_rgba(45,212,191,0.2)]">
            <Globe2 className="h-5 w-5 text-teal-300 transition-transform duration-500 group-hover:rotate-45" />
          </div>
          <div>
            <span className="font-display block text-lg font-bold tracking-[0.2em] text-white">
              NOMAD
            </span>
            <span className="block text-[10px] uppercase tracking-[0.22em] text-teal-300/85">
              Travel Universe
            </span>
          </div>
        </Link>
      </header>

      <div className="mx-auto flex max-w-md flex-col justify-center py-4 sm:py-8">
        <div className="mb-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-cyan-400/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.2em] text-cyan-200">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
            <span>Mission Access</span>
          </div>
          <h1 className="font-display mt-3 text-3xl font-bold text-white">
            Welcome Back, Explorer
          </h1>
        </div>

        {/* Active Session Banner */}
        {ready && isAuthenticated && session && (
          <GlassPanel className="mb-5 border-teal-400/35 p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-teal-400/35 bg-teal-400/15 text-teal-300">
                <UserCheck className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-mono-telemetry truncate text-xs font-semibold text-cyan-300">
                  Signed in as @{session.publicHandle}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href="/universe"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-300 to-cyan-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:brightness-110"
                  >
                    <span>Continue to Universe</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleSwitchAccount}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Log Out</span>
                  </button>
                </div>
              </div>
            </div>
          </GlassPanel>
        )}

        <GlassPanel glow className="space-y-5 p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <label className="block text-xs text-slate-300">
              <span className="mb-1.5 block font-medium text-white">
                Email or Username
              </span>
              <div
                className={`flex items-center rounded-xl border bg-[#070d1f] px-3 transition ${
                  errorField === 'identifier'
                    ? 'border-rose-400'
                    : 'border-white/15 focus-within:border-teal-400'
                }`}
              >
                <AtSign className="h-4 w-4 shrink-0 text-cyan-300" />
                <input
                  type="text"
                  name="identifier"
                  autoComplete="username"
                  required
                  placeholder="Enter your email or @username"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    if (errorField === 'identifier') {
                      setError(null);
                      setErrorField(null);
                    }
                  }}
                  className="w-full bg-transparent px-2.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none"
                />
              </div>
            </label>

            <div className="block text-xs text-slate-300">
              <label htmlFor="login-password" className="mb-1.5 block font-medium text-white">
                Password
              </label>
              <div
                className={`flex items-center rounded-xl border bg-[#070d1f] px-3 transition ${
                  errorField === 'password'
                    ? 'border-rose-400'
                    : 'border-white/15 focus-within:border-teal-400'
                }`}
              >
                <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorField === 'password') {
                      setError(null);
                      setErrorField(null);
                    }
                  }}
                  className="w-full bg-transparent px-2.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="p-1 text-slate-400 transition hover:text-white"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200"
              >
                <span>{error}</span>
                {errorField === 'identifier' && (
                  <Link href="/signup" className="font-semibold text-white underline">
                    Create Account →
                  </Link>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-300 via-cyan-400 to-blue-500 py-3.5 text-sm font-bold text-slate-950 shadow-[0_0_28px_rgba(45,212,191,0.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{submitting ? 'Signing In...' : 'Enter My Universe'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Optional OAuth Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <div className="h-px flex-1 bg-white/10" />
              <span>or continue with</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleOAuth('google')}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-white transition hover:border-teal-300/50 hover:bg-white/10"
              >
                <GoogleLogo />
                <span>Google</span>
              </button>
              <button
                type="button"
                onClick={() => handleOAuth('apple')}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold text-white transition hover:border-cyan-300/50 hover:bg-white/10"
              >
                <AppleLogo />
                <span>Apple</span>
              </button>
            </div>

            {oauthNotice && (
              <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2 text-[11px] text-amber-100">
                {oauthNotice}
              </p>
            )}
          </div>

          <div className="border-t border-white/10 pt-4 text-xs">
            <Link href="/signup" className="font-medium text-teal-300 hover:underline">
              New to NOMAD? Sign Up →
            </Link>
          </div>
        </GlassPanel>
      </div>
    </div>
  );
}
