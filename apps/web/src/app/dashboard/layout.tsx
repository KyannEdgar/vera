'use client';

import React from 'react';
import Link from 'next/link';
import Plasma from '@/components/Plasma';
import { DashboardProvider, useDashboard } from '@/components/dashboard/dashboard-context';
import { DashboardDock } from '@/components/dashboard/dashboard-dock';
import { CreateMonitorModal } from '@/components/dashboard/create-monitor-modal';
import { EditMonitorModal } from '@/components/dashboard/edit-monitor-modal';

function DashboardShell({ children }: { children: React.ReactNode }) {
  const { authStatus, apiConfigured, backgroundEnabled, actionError, clearActionError } =
    useDashboard();

  // Strictly block protected UI and never show placeholder telemetry when unauthenticated
  if (authStatus !== 'authenticated') {
    return (
      <div className="min-h-screen bg-[#06040d] text-zinc-100 flex flex-col items-center justify-center p-6 gap-4">
        <div className="flex items-center gap-2.5">
          <span className="font-satoshi text-2xl font-bold tracking-tight text-white">
            vera
          </span>
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-400" />
          </span>
        </div>
        <p className="font-satoshi text-sm font-bold text-zinc-300">
          {authStatus === 'checking' ? 'Verifying session...' : 'Redirecting to sign in...'}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#06040d] text-zinc-100 relative overflow-x-hidden antialiased selection:bg-purple-500/30 selection:text-white dashboard-selectable">
      {/* Ambient Plasma Background (toggleable in Settings) */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        {backgroundEnabled && (
          <Plasma
            color="#a855f7"
            speed={1}
            direction="forward"
            scale={1}
            twist={1}
            softness={0.5}
            shine={1}
            mouseInteractive
            wave={1}
            brightness={1}
            grain={0.04}
            quality={0.75}
            fade={0}
            opacity={1}
            intro
            lightMode={false}
          />
        )}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(6,4,13,0.32)_0%,rgba(6,4,13,0.82)_100%)]" />
      </div>

      {/* Main Scroll Container (pb-28 clears Bottom Dock cleanly) */}
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Compact Top Utility Identity Strip */}
        <header className="w-full max-w-7xl mx-auto px-4 sm:px-8 pt-5 pb-2 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="font-satoshi text-xl font-bold tracking-tight text-white hover:opacity-80 transition-opacity"
            >
              vera
            </Link>
            <span className="text-zinc-600 font-satoshi text-xs font-bold">/</span>
            <span className="font-satoshi font-semibold text-xs text-zinc-300">
              ap-southeast-1
            </span>
          </div>

          {!apiConfigured && (
            <span className="px-3 py-1 rounded-full bg-amber-950/70 border border-amber-500/40 font-satoshi text-[11px] font-bold text-amber-200">
              Monitoring service unavailable
            </span>
          )}
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 pt-3 pb-28 space-y-5">
          {children}
        </main>
      </div>

      {/* Bottom-Centered Navigation Dock */}
      <DashboardDock />

      {/* Global Probe Modals */}
      <CreateMonitorModal />
      <EditMonitorModal />

      {/* Non-shifting action error toast */}
      {actionError && (
        <div
          role="alert"
          className="fixed top-5 right-5 z-[80] max-w-md rounded-2xl bg-rose-950/95 border border-rose-500/60 px-4 py-3 shadow-2xl flex items-center justify-between gap-3 font-satoshi text-xs font-bold text-rose-100"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={clearActionError}
            className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardProvider>
      <DashboardShell>{children}</DashboardShell>
    </DashboardProvider>
  );
}
