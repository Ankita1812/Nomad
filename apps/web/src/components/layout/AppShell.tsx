'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Award,
  Clock,
  Compass,
  Globe2,
  LogIn,
  LogOut,
  MoreHorizontal,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useNomad } from '@/context/NomadContext';

const NAV_ITEMS = [
  { href: '/universe', label: 'My Universe', icon: Globe2, accent: 'text-cyan-300' },
  { href: '/explore', label: 'Explore', icon: Compass, accent: 'text-teal-300' },
  { href: '/insights', label: 'Insights', icon: TrendingUp, accent: 'text-sky-300' },
  { href: '/achievements', label: 'Achievements', icon: Award, accent: 'text-amber-300' },
  { href: '/timeline', label: 'My Timeline', icon: Clock, accent: 'text-violet-300' },
  { href: '/wrapped', label: 'My Wrapped', icon: Sparkles, accent: 'text-rose-300' },
  { href: '/friends', label: 'Friends', icon: Users, accent: 'text-emerald-300' },
] as const;

const MOBILE_PRIMARY_HREFS = new Set(['/universe', '/explore', '/timeline', '/wrapped']);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    isAuthenticated,
    dataset,
    levelInfo,
    logoutAccount,
  } = useNomad();
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const travelerDisplay = dataset.profile.travelerName || dataset.profile.displayName;
  const publicHandle = dataset.socialProfile.username;

  const handleLogout = async () => {
    setMobileMoreOpen(false);
    await logoutAccount();
    router.push('/login');
  };

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="nomad-sidebar hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:overflow-y-auto md:border-r md:border-teal-400/15 md:bg-[#050a18]/85 md:backdrop-blur-xl">
        <div className="flex items-center justify-between px-5 py-5">
          <Link href="/universe" className="group flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-teal-400/45 bg-gradient-to-br from-teal-400/20 to-cyan-400/15 shadow-[0_0_24px_rgba(45,212,191,0.22)]">
              <Globe2 className="h-5 w-5 text-teal-300 transition-transform duration-500 group-hover:rotate-45" />
            </div>
            <div>
              <span className="font-display block text-lg font-bold tracking-[0.18em] text-white">
                NOMAD
              </span>
              <span className="block text-[10px] uppercase tracking-[0.22em] text-teal-300">
                Travel Universe
              </span>
            </div>
          </Link>
        </div>

        <nav aria-label="Primary Navigation" className="flex-1 space-y-1 px-3 py-2">
          {NAV_ITEMS.map(({ href, label, icon: Icon, accent }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'nomad-nav-active border border-teal-400/35 bg-gradient-to-r from-teal-400/15 to-cyan-400/10 text-slate-100 shadow-[inset_0_0_20px_rgba(45,212,191,0.09)]'
                    : 'border border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-100'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? accent : 'text-slate-400'}`} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Profile & Settings Avatar Button (N) */}
        <div className="m-3 rounded-2xl border border-teal-400/20 bg-gradient-to-br from-white/[0.05] to-teal-400/[0.04] p-3">
          <Link
            href="/settings"
            aria-label="Open Profile & Settings"
            className={`group flex items-center gap-3 rounded-xl p-1.5 transition ${
              pathname === '/settings'
                ? 'bg-teal-400/15 ring-1 ring-teal-400/40'
                : 'hover:bg-white/5'
            }`}
          >
            {dataset.profile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={dataset.profile.avatarUrl}
                alt={travelerDisplay}
                className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-teal-400/50 shadow-sm"
              />
            ) : (
              <span className="font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-rose-500 text-sm font-bold text-white shadow-sm">
                {travelerDisplay.charAt(0).toUpperCase() || 'N'}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5 text-xs">
                <span className="truncate font-semibold text-white">{travelerDisplay}</span>
                <span className="font-mono-telemetry shrink-0 rounded-md bg-teal-400/15 px-1.5 py-0.5 text-[10px] text-teal-300">
                  LVL {levelInfo.level}
                </span>
              </div>
              <p className="font-mono-telemetry truncate text-[10px] text-cyan-300/90">
                @{publicHandle}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400 group-hover:text-teal-300">
                Profile &amp; Settings →
              </p>
            </div>
          </Link>

          <div className="mt-2.5 border-t border-white/10 pt-2.5 text-[11px]">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-400/25 bg-rose-500/10 py-1.5 font-medium text-rose-200 transition hover:bg-rose-500/20"
              >
                <LogOut className="h-3 w-3" />
                <span>Log Out</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                <Link
                  href="/login"
                  className="flex items-center justify-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-400/10 py-1.5 font-medium text-cyan-200 transition hover:bg-cyan-400/20"
                >
                  <LogIn className="h-3 w-3" />
                  <span>Log In</span>
                </Link>
                <Link
                  href="/signup"
                  className="flex items-center justify-center gap-1 rounded-lg bg-gradient-to-r from-teal-300 to-cyan-400 py-1.5 font-semibold text-slate-950 transition hover:brightness-110"
                >
                  <UserPlus className="h-3 w-3" />
                  <span>Sign Up</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0 md:pl-64">
        <main className="flex-1">{children}</main>
      </div>

      {/* Mobile Compact Bottom Navigation */}
      <nav
        aria-label="Mobile Navigation"
        className="glass-panel fixed inset-x-2 bottom-2 z-40 flex items-center justify-around rounded-2xl px-2 py-2 md:hidden"
      >
        {NAV_ITEMS.filter((i) => MOBILE_PRIMARY_HREFS.has(i.href)).map(
          ({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-medium transition ${
                  active ? 'text-cyan-300' : 'text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{label.replace('My ', '')}</span>
              </Link>
            );
          }
        )}
        <button
          type="button"
          onClick={() => setMobileMoreOpen((v) => !v)}
          className="flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[10px] font-medium text-slate-400"
        >
          <MoreHorizontal className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {mobileMoreOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-sm md:hidden">
          <div className="glass-panel-glow w-full rounded-t-3xl p-5 pb-8">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-display text-sm font-semibold uppercase tracking-widest text-cyan-300">
                Mission Navigation
              </span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Close navigation drawer"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.filter((i) => !MOBILE_PRIMARY_HREFS.has(i.href)).map(
                ({ href, label, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMobileMoreOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3 text-sm text-slate-200"
                  >
                    <Icon className="h-4 w-4 text-cyan-300" />
                    <span>{label}</span>
                  </Link>
                )
              )}
              <Link
                href="/settings"
                onClick={() => setMobileMoreOpen(false)}
                className="col-span-2 flex items-center gap-3 rounded-xl border border-teal-400/25 bg-teal-400/10 px-3.5 py-3 text-sm text-white"
              >
                {dataset.profile.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={dataset.profile.avatarUrl}
                    alt={travelerDisplay}
                    className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-teal-400/50"
                  />
                ) : (
                  <span className="font-display flex h-7 w-7 items-center justify-center rounded-full border border-teal-400/50 bg-teal-400/20 text-xs font-bold">
                    {travelerDisplay.charAt(0).toUpperCase() || 'N'}
                  </span>
                )}
                <span>Profile &amp; Settings ({travelerDisplay})</span>
              </Link>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-200"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log Out ({travelerDisplay} · @{publicHandle})</span>
                </button>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileMoreOpen(false)}
                    className="flex items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-400/10 px-3 py-2.5 text-xs font-semibold text-cyan-200"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>Log In</span>
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileMoreOpen(false)}
                    className="flex items-center justify-center gap-2 rounded-xl border border-teal-400/35 bg-teal-400/15 px-3 py-2.5 text-xs font-semibold text-teal-200"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Sign Up</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
