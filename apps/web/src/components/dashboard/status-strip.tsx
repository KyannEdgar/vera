'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { HugeiconsIcon } from '@hugeicons/react';
import { Clock01Icon, Edit02Icon, RefreshIcon } from '@hugeicons/core-free-icons';
import { useDashboard } from './dashboard-context';
import { SurfaceBox } from './surface-box';

export function StatusStrip() {
  const { selectedMonitor, probeMonitorNow, isProbing, openEditModal, surfaceMode, account } =
    useDashboard();
  const readoutRef = useRef<HTMLDivElement>(null);
  const prevIdRef = useRef<string | null>(null);

  useEffect(() => {
    const el = readoutRef.current;
    if (!el || !selectedMonitor) return;
    if (prevIdRef.current === null) {
      prevIdRef.current = selectedMonitor.id;
      return;
    }
    if (prevIdRef.current === selectedMonitor.id) return;
    prevIdRef.current = selectedMonitor.id;

    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { opacity: 0.25, y: 8 },
      { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' }
    );
  }, [selectedMonitor]);

  if (!selectedMonitor) return null;

  const { id, status, currentLatencyMs, lastCheckedText, name } = selectedMonitor;

  const badgeStyle =
    status === 'DOWN'
      ? 'bg-rose-500/20 text-rose-300 border-rose-500/60 shadow-[0_0_24px_-6px_rgba(244,63,94,0.8)]'
      : status === 'DEGRADED'
        ? 'bg-amber-500/20 text-amber-300 border-amber-400/60 shadow-[0_0_24px_-6px_rgba(251,191,36,0.65)]'
        : status === 'PENDING'
          ? 'bg-zinc-500/20 text-zinc-200 border-zinc-400/50'
          : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/60 shadow-[0_0_24px_-6px_rgba(52,211,153,0.65)]';

  const dotStyle =
    status === 'DOWN'
      ? 'bg-rose-400'
      : status === 'DEGRADED'
        ? 'bg-amber-400'
        : status === 'PENDING'
          ? 'bg-zinc-400'
          : 'bg-emerald-400';

  const latencyColor =
    status === 'DOWN'
      ? 'text-rose-300'
      : status === 'DEGRADED'
        ? 'text-amber-300'
        : status === 'PENDING'
          ? 'text-zinc-400'
          : 'text-white';

  const actionSecondaryClass =
    surfaceMode === 'glass'
      ? 'bg-white/[0.08] hover:bg-white/[0.16] border-white/20 backdrop-blur-md text-zinc-200 hover:text-white'
      : 'bg-[#22202b] hover:bg-[#2c2938] border-white/10 text-zinc-200 hover:text-white';

  return (
    <SurfaceBox
      surfaceMode={surfaceMode}
      borderRadius={18}
      className="h-full flex items-center"
      aria-label="Monitor Live Status"
    >
      <div className="w-full h-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 flex-nowrap">
        {/* Left Metadata Container (strictly min-w-0 flex-1 so right CTA never wraps) */}
        <div
          ref={readoutRef}
          className="min-w-0 flex-1 flex items-center gap-3 sm:gap-4 overflow-hidden"
        >
          <span
            className={`shrink-0 inline-flex items-center gap-2 px-3 py-1 rounded-xl border font-satoshi text-sm sm:text-base font-extrabold tracking-wide ${badgeStyle}`}
          >
            <span className={`h-2 w-2 rounded-full ${dotStyle}`} />
            <span>{status}</span>
          </span>

          <div className="min-w-0 flex-1 flex flex-col justify-center">
            <h1 className="font-satoshi text-lg sm:text-xl font-bold text-white tracking-tight truncate">
              {name}
            </h1>
            <div className="flex items-center gap-3 font-satoshi font-semibold text-xs text-zinc-300 truncate">
              <span className="inline-flex items-baseline gap-1.5 shrink-0">
                <span className="text-zinc-400">Latency</span>
                <span className={`font-bold tabular-nums ${latencyColor}`}>
                  {currentLatencyMs !== null ? `${currentLatencyMs}ms` : '—'}
                </span>
              </span>
              <span className="text-zinc-600 shrink-0">·</span>
              <span className="inline-flex items-center gap-1.5 truncate text-zinc-300">
                <HugeiconsIcon icon={Clock01Icon} size={13} strokeWidth={2} className="text-zinc-400 shrink-0" />
                <span className="truncate">
                  {status === 'PENDING' ? 'Awaiting first check' : `Checked ${lastCheckedText}`}
                </span>
              </span>
            </div>
          </div>
        </div>

        {/* Right Anchored Actions (never wraps) */}
        <div className="shrink-0 flex items-center gap-2">
          <button
            type="button"
            onClick={() => openEditModal(id)}
            aria-label={`Edit ${name}`}
            title="Inspect / Edit Probe"
            className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors cursor-pointer shrink-0 ${actionSecondaryClass}`}
          >
            <HugeiconsIcon icon={Edit02Icon} size={15} strokeWidth={2} />
          </button>

          <button
            type="button"
            disabled={isProbing}
            onClick={() => probeMonitorNow(id)}
            title={`Manual probe (${account.manualProbesRemaining}/${account.limits.maxDailyManualProbes} left today)`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-60 font-satoshi text-xs font-extrabold tracking-wide transition-all active:scale-95 cursor-pointer disabled:cursor-wait shrink-0 whitespace-nowrap"
          >
            <HugeiconsIcon
              icon={RefreshIcon}
              size={14}
              strokeWidth={2.2}
              className={isProbing ? 'animate-spin' : ''}
            />
            <span>{isProbing ? 'PROBING...' : 'PROBE NOW'}</span>
          </button>
        </div>
      </div>
    </SurfaceBox>
  );
}
