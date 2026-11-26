'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useDashboard } from './dashboard-context';

export function HttpStatusTool({ isMaximized = false }: { isMaximized?: boolean }) {
  const { selectedMonitor, timeRange } = useDashboard();
  const animRef = useRef<HTMLDivElement>(null);
  const firstMountRef = useRef(true);

  const summary = selectedMonitor?.httpSummary?.[timeRange] ?? null;
  const monitorId = selectedMonitor?.id ?? '';

  useEffect(() => {
    const el = animRef.current;
    if (!el || !selectedMonitor) return;
    if (firstMountRef.current) {
      firstMountRef.current = false;
      return;
    }
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { opacity: 0.4, y: 6 },
      { opacity: 1, y: 0, duration: 0.26, ease: 'power2.out' }
    );
  }, [timeRange, monitorId, selectedMonitor]);

  if (!selectedMonitor) return null;

  if (!summary) {
    return (
      <div
        ref={animRef}
        className={`${
          isMaximized ? 'flex-1 min-h-[340px]' : 'h-[175px]'
        } rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4`}
      >
        <p className="font-satoshi text-sm font-bold text-zinc-200">
          No HTTP responses in {timeRange} window
        </p>
        <p className="font-satoshi text-xs font-medium text-zinc-400">
          Run Probe Now to record 2xx–5xx response distribution.
        </p>
      </div>
    );
  }

  const total = Math.max(1, summary.s2xx + summary.s3xx + summary.s4xx + summary.s5xx);
  const buckets = [
    { key: '2xx OK', count: summary.s2xx, color: 'bg-emerald-400', text: 'text-emerald-300' },
    { key: '3xx Redirect', count: summary.s3xx, color: 'bg-cyan-400', text: 'text-cyan-300' },
    { key: '4xx Client', count: summary.s4xx, color: 'bg-amber-400', text: 'text-amber-300' },
    { key: '5xx Server', count: summary.s5xx, color: 'bg-rose-500', text: 'text-rose-300' },
  ];

  return (
    <div
      ref={animRef}
      className={`font-satoshi text-xs sm:text-sm font-semibold tabular-nums ${
        isMaximized ? 'flex-1 flex flex-col justify-center gap-5 max-w-3xl mx-auto w-full' : 'space-y-4'
      }`}
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-300">Window ({timeRange})</span>
          <span className="font-bold text-white">{total.toLocaleString()} probes</span>
        </div>
        <div className="w-full h-3.5 rounded-full bg-white/[0.06] overflow-hidden flex gap-0.5 p-0.5">
          {buckets.map((b) =>
            b.count > 0 ? (
              <div
                key={b.key}
                title={`${b.key}: ${b.count}`}
                className={`h-full rounded-full ${b.color}`}
                style={{ width: `${Math.max(3, Math.round((b.count / total) * 100))}%` }}
              />
            ) : null
          )}
        </div>
      </div>

      <div className="space-y-2">
        {buckets.map((bucket) => {
          const pct = ((bucket.count / total) * 100).toFixed(1);
          return (
            <div
              key={bucket.key}
              className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/35 border border-white/10"
            >
              <div className="flex items-center gap-2.5">
                <span className={`h-2 w-2 rounded-full ${bucket.color}`} />
                <span className="text-zinc-200">{bucket.key}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-zinc-400 text-xs">{pct}%</span>
                <span className={`font-bold ${bucket.text}`}>
                  {bucket.count.toLocaleString()}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
