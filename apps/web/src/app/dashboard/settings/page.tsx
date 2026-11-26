'use client';

import React, { useMemo } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  CheckmarkCircle02Icon,
  RefreshIcon,
  Settings02Icon,
  Shield01Icon,
  SlidersHorizontalIcon,
  ViewIcon,
  ViewOffIcon,
} from '@hugeicons/core-free-icons';
import {
  TELEMETRY_TOOL_CATALOG,
  useDashboard,
  type SurfaceMode,
} from '@/components/dashboard/dashboard-context';
import {
  CustomizableBentoGrid,
  type DashboardBentoTool,
} from '@/components/dashboard/customizable-bento-grid';
import type { DashboardSection } from '@/components/dashboard/telemetry-data';

const TELEMETRY_SECTIONS: Exclude<DashboardSection, 'settings'>[] = [
  'monitors',
  'incidents',
  'analytics',
];

export default function SettingsPage() {
  const {
    account,
    surfaceMode,
    setSurfaceMode,
    backgroundEnabled,
    setBackgroundEnabled,
    hiddenTools,
    toggleToolVisibility,
    expandAllTools,
    resetLayout,
  } = useDashboard();

  const tools: DashboardBentoTool[] = useMemo(() => {
    const surfaceButtonBase =
      surfaceMode === 'glass'
        ? 'bg-white/[0.06] backdrop-blur-md border-white/15 hover:border-white/30'
        : 'bg-[#0e0d12] border-white/10 hover:border-white/25';

    const rowButtonBase =
      surfaceMode === 'glass'
        ? 'bg-white/[0.06] border-white/15 text-zinc-100 hover:bg-white/[0.12]'
        : 'bg-[#22202b] border-white/10 text-zinc-100 hover:bg-[#2c2938]';

    const monitorPct = Math.min(
      100,
      Math.round((account.monitorsCount / Math.max(1, account.limits.maxMonitors)) * 100)
    );
    const manualProbePct = Math.min(
      100,
      Math.round(
        (account.manualProbesUsedToday / Math.max(1, account.limits.maxDailyManualProbes)) * 100
      )
    );
    const minIntervalMin = Math.min(...account.limits.allowedIntervalsMinutes);

    return [
      {
        id: 'account-plan-quotas',
        title: 'Account, Plan & Quotas',
        icon: <HugeiconsIcon icon={Shield01Icon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12',
        hideable: false,
        renderBody: () => (
          <div className="space-y-4 font-satoshi">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-base sm:text-lg font-bold text-white">
                    {account.email}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/50 text-purple-200 text-[11px] font-extrabold uppercase tracking-wider">
                    {account.limits.label} Plan
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                      account.source === 'live'
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                    }`}
                  >
                    {account.source === 'live' ? 'Cognito Verified Session' : 'Service Unavailable'}
                  </span>
                </div>
                <p className="text-xs font-medium text-zinc-400">
                  Min probe interval: {minIntervalMin}m · Alert recipients per monitor: up to{' '}
                  {account.limits.maxAlertEmailsPerMonitor}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] border border-purple-400/35 text-xs font-bold text-purple-200">
                  <span>Pro &amp; Team Tiers — Coming Soon</span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Active Monitors Quota */}
              <div className={`p-4 rounded-2xl border space-y-2.5 ${surfaceButtonBase}`}>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-zinc-200">Active Monitors</span>
                  <span className="text-white tabular-nums">
                    {account.monitorsCount} / {account.limits.maxMonitors}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-purple-500 to-cyan-400 transition-all duration-300"
                    style={{ width: `${monitorPct}%` }}
                  />
                </div>
                <p className="text-[11px] font-medium text-zinc-400">
                  EventBridge Scheduler active target slots
                </p>
              </div>

              {/* Daily Manual Probes Quota */}
              <div className={`p-4 rounded-2xl border space-y-2.5 ${surfaceButtonBase}`}>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-zinc-200">Manual &ldquo;Probe Now&rdquo; Quota (UTC)</span>
                  <span className="text-white tabular-nums">
                    {account.manualProbesUsedToday} / {account.limits.maxDailyManualProbes} used
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      account.manualProbesRemaining === 0
                        ? 'bg-rose-500'
                        : 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                    }`}
                    style={{ width: `${manualProbePct}%` }}
                  />
                </div>
                <p className="text-[11px] font-medium text-zinc-400">
                  {account.manualProbesRemaining} remaining today · Resets at 00:00 UTC
                </p>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'appearance-surface-mode',
        title: 'Appearance & Surface Mode',
        icon: <HugeiconsIcon icon={Settings02Icon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12 lg:col-span-7',
        hideable: false,
        renderBody: () => (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  {
                    id: 'solid' as SurfaceMode,
                    label: 'Solid Dark Mode',
                    spec: 'Opaque #121116 · High contrast borders',
                  },
                  {
                    id: 'glass' as SurfaceMode,
                    label: 'Glass Mode',
                    spec: 'GlassSurface refraction · GlassIcons dock',
                  },
                ] as const
              ).map((option) => {
                const active = surfaceMode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setSurfaceMode(option.id)}
                    className={`text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                      active
                        ? 'bg-purple-600/25 border-purple-400/70 shadow-[0_0_24px_-8px_rgba(168,85,247,0.7)]'
                        : surfaceButtonBase
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-satoshi text-base font-bold text-white">
                        {option.label}
                      </span>
                      {active && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500 text-white font-satoshi text-[10px] font-extrabold">
                          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={12} strokeWidth={2.2} />
                          <span>ACTIVE</span>
                        </span>
                      )}
                    </div>
                    <p className="font-satoshi font-medium text-xs text-zinc-300">{option.spec}</p>
                  </button>
                );
              })}
            </div>

            {/* Animated Plasma Background Switch */}
            <div
              className={`flex items-center justify-between gap-4 px-4 py-3 rounded-2xl border font-satoshi ${surfaceButtonBase}`}
            >
              <div>
                <div className="text-sm font-bold text-white">Animated Background</div>
                <p className="text-xs font-medium text-zinc-400">
                  Toggle the WebGL Plasma backdrop for maximum GPU &amp; battery savings.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={backgroundEnabled}
                aria-label="Toggle animated background"
                onClick={() => setBackgroundEnabled(!backgroundEnabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                  backgroundEnabled
                    ? 'bg-purple-600 border-purple-400'
                    : 'bg-zinc-800 border-white/15'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    backgroundEnabled ? 'translate-x-5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/10 font-satoshi text-xs font-semibold">
              <span className="text-zinc-300">Persistence</span>
              <span className="text-emerald-300 font-bold">localStorage synchronized</span>
            </div>
          </div>
        ),
      },
      {
        id: 'tool-visibility-layout',
        title: 'Tool Visibility & Reset Layout',
        icon: <HugeiconsIcon icon={SlidersHorizontalIcon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12 lg:col-span-5',
        hideable: false,
        renderBody: () => (
          <div className="space-y-4 font-satoshi text-xs font-semibold">
            <div
              data-lenis-prevent
              className="space-y-3 max-h-[280px] overflow-y-auto overscroll-contain pr-1.5"
            >
              {TELEMETRY_SECTIONS.map((sec) => (
                <div key={sec} className="space-y-1.5">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-bold">
                    {sec}
                  </div>
                  <div className="space-y-1">
                    {TELEMETRY_TOOL_CATALOG[sec].map((tool) => {
                      const isHidden = Boolean(hiddenTools[tool.id]);
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => toggleToolVisibility(tool.id)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            isHidden
                              ? 'bg-black/40 border-white/5 text-zinc-500'
                              : rowButtonBase
                          }`}
                        >
                          <span className="truncate">{tool.title}</span>
                          <HugeiconsIcon
                            icon={isHidden ? ViewOffIcon : ViewIcon}
                            size={14}
                            strokeWidth={2}
                            className={isHidden ? 'text-zinc-600' : 'text-purple-400 shrink-0'}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-white/10 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={expandAllTools}
                className={`flex-1 px-3 py-2 rounded-xl border font-bold text-xs transition-colors cursor-pointer ${rowButtonBase}`}
              >
                Expand All
              </button>
              <button
                type="button"
                onClick={() => resetLayout()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 font-extrabold text-xs transition-colors cursor-pointer"
              >
                <HugeiconsIcon icon={RefreshIcon} size={13} strokeWidth={2.2} />
                <span>Reset Layout</span>
              </button>
            </div>
          </div>
        ),
      },
    ];
  }, [
    account,
    surfaceMode,
    setSurfaceMode,
    backgroundEnabled,
    setBackgroundEnabled,
    hiddenTools,
    toggleToolVisibility,
    expandAllTools,
    resetLayout,
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-satoshi text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Settings
        </h1>
      </div>

      <CustomizableBentoGrid section="settings" tools={tools} />
    </div>
  );
}
