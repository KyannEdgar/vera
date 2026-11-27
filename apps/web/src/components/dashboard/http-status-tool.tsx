'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { useDashboard } from './dashboard-context';
import { formatUtcStamp, TIME_WINDOW_MS } from './telemetry-data';

export function HttpStatusTool({ isMaximized = false }: { isMaximized?: boolean }) {
  const { selectedMonitor, timeRange, allChecksByMonitorId } = useDashboard();
  const animRef = useRef<HTMLDivElement>(null);
  const firstMountRef = useRef(true);

  const summary = selectedMonitor?.httpSummary?.[timeRange] ?? null;
  const monitorId = selectedMonitor?.id ?? '';

  useEffect(() => {
    const el = animRef.current;
    if (!el || !monitorId) return;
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
  }, [timeRange, monitorId]);

  const codeBreakdown = useMemo(() => {
    if (!isMaximized || !monitorId) return [];
    const checks = allChecksByMonitorId[monitorId] ?? [];
    const cutoffMs = Date.now() - TIME_WINDOW_MS[timeRange];
    const windowChecks = checks.filter((c) => Date.parse(c.timestamp) >= cutoffMs);
    if (windowChecks.length === 0) return [];

    const map = new Map<
      string,
      { label: string; category: string; tone: string; count: number; latencySum: number; lastSeenIso: string }
    >();

    for (const c of windowChecks) {
      const code = typeof c.statusCode === 'number' ? String(c.statusCode) : 'NET_ERR';
      const category =
        typeof c.statusCode !== 'number'
          ? 'Socket / TLS / Timeout'
          : c.statusCode >= 500
            ? 'Server Error'
            : c.statusCode >= 400
              ? 'Client / Auth'
              : c.statusCode >= 300
                ? 'Redirect'
                : 'Healthy OK';
      const tone =
        typeof c.statusCode !== 'number' || c.statusCode >= 500
          ? 'text-rose-300 border-rose-500/40 bg-rose-500/15'
          : c.statusCode >= 400
            ? 'text-amber-300 border-amber-400/40 bg-amber-500/15'
            : c.statusCode >= 300
              ? 'text-cyan-300 border-cyan-500/40 bg-cyan-500/15'
              : 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15';

      const existing = map.get(code);
      if (existing) {
        existing.count += 1;
        existing.latencySum += c.latencyMs;
        if (Date.parse(c.timestamp) > Date.parse(existing.lastSeenIso)) {
          existing.lastSeenIso = c.timestamp;
        }
      } else {
        map.set(code, {
          label: code === 'NET_ERR' ? 'NET ERR' : code,
          category,
          tone,
          count: 1,
          latencySum: c.latencyMs,
          lastSeenIso: c.timestamp,
        });
      }
    }

    const totalCount = windowChecks.length;
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .map((item) => ({
        ...item,
        sharePct: ((item.count / totalCount) * 100).toFixed(1),
        avgLatencyMs: Math.round(item.latencySum / item.count),
        lastSeenUtc: formatUtcStamp(item.lastSeenIso),
      }));
  }, [isMaximized, monitorId, allChecksByMonitorId, timeRange]);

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
        isMaximized ? 'flex-1 flex flex-col gap-5 max-w-4xl mx-auto w-full min-h-0' : 'space-y-4'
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

      {isMaximized && codeBreakdown.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between text-xs">
            <h4 className="font-bold text-zinc-200 uppercase tracking-wider text-[11px]">
              Exact Status Code Timeline ({timeRange})
            </h4>
            <span className="text-zinc-400">{codeBreakdown.length} distinct response codes</span>
          </div>
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/35">
            <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.04] font-satoshi text-zinc-200 text-[11px] font-bold uppercase tracking-wider">
                  <th className="py-2 px-3">Code</th>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3">Probes</th>
                  <th className="py-2 px-3">Share</th>
                  <th className="py-2 px-3">Avg Latency</th>
                  <th className="py-2 px-3">Last Seen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {codeBreakdown.map((item) => (
                  <tr key={item.label} className="hover:bg-white/[0.04] transition-colors">
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded border text-[11px] font-bold ${item.tone}`}>
                        {item.label}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-zinc-200 font-satoshi whitespace-nowrap">
                      {item.category}
                    </td>
                    <td className="py-2 px-3 text-white font-bold whitespace-nowrap">
                      {item.count.toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-zinc-300 whitespace-nowrap">{item.sharePct}%</td>
                    <td className="py-2 px-3 text-cyan-300 whitespace-nowrap">
                      {item.avgLatencyMs}ms
                    </td>
                    <td className="py-2 px-3 text-zinc-300 whitespace-nowrap">{item.lastSeenUtc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
