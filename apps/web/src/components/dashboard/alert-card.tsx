'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Alert02Icon,
  ArrowRight01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
} from '@hugeicons/core-free-icons';
import { useDashboard } from './dashboard-context';
import { SurfaceBox } from './surface-box';

export function MonitorAlertCard() {
  const { selectedMonitor, surfaceMode } = useDashboard();
  const cardBodyRef = useRef<HTMLDivElement>(null);
  const prevKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const el = cardBodyRef.current;
    if (!el || !selectedMonitor) return;
    const key = `${selectedMonitor.id}:${selectedMonitor.status}`;
    if (prevKeyRef.current === null) {
      prevKeyRef.current = key;
      return;
    }
    if (prevKeyRef.current === key) return;
    prevKeyRef.current = key;

    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { opacity: 0.25, y: 8 },
      { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' }
    );
  }, [selectedMonitor]);

  if (!selectedMonitor) return null;

  // Exception to Glass Mode: Active Incident Alert Card stays SOLID high-contrast red on DOWN
  if (selectedMonitor.status === 'DOWN' && selectedMonitor.incident) {
        const { durationMinutes, startedAtUtc, httpCode, error } = selectedMonitor.incident;
    return (
      <div
        role="alert"
        className="h-full min-h-[84px] rounded-[18px] bg-rose-950/95 border border-rose-500/70 px-4 py-3.5 text-white shadow-[0_10px_32px_-10px_rgba(225,29,72,0.8)] flex flex-col justify-between gap-2"
      >
        <div ref={cardBodyRef} className="flex flex-col justify-between h-full gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-rose-400 animate-ping shrink-0" />
              <span className="font-satoshi text-xs font-extrabold uppercase tracking-wider text-rose-100">
                Active Incident
              </span>
            </div>
            <Link
              href="/dashboard/incidents"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/30 hover:bg-rose-500/45 border border-rose-400/50 font-satoshi text-[11px] font-bold text-white transition-colors"
            >
              <span>Incidents</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={12} strokeWidth={2.2} />
            </Link>
          </div>

          <div className="flex items-start gap-2 font-satoshi text-xs sm:text-[13px] font-bold text-rose-50 leading-snug">
            <HugeiconsIcon icon={Alert02Icon} size={15} strokeWidth={2.2} className="text-rose-300 shrink-0 mt-0.5" />
            <span>
              Down for {durationMinutes}m · Started {startedAtUtc} ·{' '}
              {httpCode !== null ? `HTTP ${httpCode}` : error}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const isDegraded = selectedMonitor.status === 'DEGRADED';
  const isPending = selectedMonitor.status === 'PENDING';

  return (
    <SurfaceBox
      surfaceMode={surfaceMode}
      borderRadius={18}
      className="h-full min-h-[84px]"
      aria-label="Incident Status"
    >
      <div ref={cardBodyRef} className="h-full px-4 py-3.5 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <HugeiconsIcon
              icon={isPending ? Clock01Icon : isDegraded ? Alert02Icon : CheckmarkCircle02Icon}
              size={15}
              strokeWidth={2.2}
              className={
                isPending
                  ? 'text-zinc-400'
                  : isDegraded
                    ? 'text-amber-400'
                    : 'text-emerald-400'
              }
            />
            <span className="font-satoshi text-xs font-bold uppercase tracking-wider text-white">
              {isPending
                ? 'Pending Sample'
                : isDegraded
                  ? 'Latency Elevated'
                  : 'No Active Incidents'}
            </span>
          </div>
          <Link
            href="/dashboard/incidents"
            className="inline-flex items-center gap-1 font-satoshi text-xs font-semibold text-zinc-300 hover:text-white transition-colors"
          >
            <span>Log</span>
            <HugeiconsIcon icon={ArrowRight01Icon} size={12} strokeWidth={2} />
          </Link>
        </div>

        <p className="font-satoshi font-medium text-xs text-zinc-300 leading-snug">
          {isPending
            ? 'Run a manual probe or await first scheduled sample.'
            : isDegraded
              ? 'All checks succeeding with elevated response tail.'
              : 'All systems nominal'}
        </p>
      </div>
    </SurfaceBox>
  );
}
