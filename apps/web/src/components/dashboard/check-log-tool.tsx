'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Download01Icon,
  Search01Icon,
} from '@hugeicons/core-free-icons';
import { useDashboard } from './dashboard-context';
import { FilterPillGroup } from './filter-controls';
import { TelemetryExportModal } from './telemetry-export-tool';

type OutcomeFilter = 'ALL' | 'UP' | 'SLOW' | 'DOWN';

export function CheckLogTool({ isMaximized = false }: { isMaximized?: boolean }) {
  const { selectedMonitor, allChecksByMonitorId, surfaceMode } = useDashboard();
  const [page, setPage] = useState(1);
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  const firstMountRef = useRef(true);

  const pageSize = isMaximized ? 14 : 8;
  const monitorId = selectedMonitor?.id ?? '';
  const monitorSlowThresholdMs = selectedMonitor?.slowThresholdMs ?? 400;
  const logs = useMemo(() => selectedMonitor?.logs ?? [], [selectedMonitor]);

  const rawTimingByCheckId = useMemo(() => {
    const map = new Map<string, { dnsMs: number; tlsMs: number; ttfbMs: number }>();
    if (!monitorId) return map;
    for (const c of allChecksByMonitorId[monitorId] ?? []) {
      if (c.timing) {
        map.set(c.checkId, {
          dnsMs: c.timing.dnsMs,
          tlsMs: c.timing.tlsMs,
          ttfbMs: c.timing.ttfbMs,
        });
      }
    }
    return map;
  }, [allChecksByMonitorId, monitorId]);

  const classifyRow = (row: (typeof logs)[number]): Exclude<OutcomeFilter, 'ALL'> => {
    const isFailure =
      row.status === 'DOWN' ||
      row.httpCode === null ||
      (row.httpCode !== null && row.httpCode >= 400);
    if (isFailure) return 'DOWN';
    if (row.status === 'DEGRADED' || row.latencyMs >= monitorSlowThresholdMs) return 'SLOW';
    return 'UP';
  };

  const outcomeCounts = useMemo(() => {
    const counts = { ALL: logs.length, UP: 0, SLOW: 0, DOWN: 0 };
    for (const row of logs) {
      counts[classifyRow(row)] += 1;
    }
    return counts;
  }, [logs, monitorSlowThresholdMs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((row) => {
      const outcome = classifyRow(row);
      if (outcomeFilter !== 'ALL' && outcome !== outcomeFilter) return false;
      if (!q) return true;
      const codeMatch = row.httpCode !== null && String(row.httpCode).includes(q);
      const errMatch = row.error.toLowerCase().includes(q);
      const tsMatch = row.timestamp.toLowerCase().includes(q);
      return codeMatch || errMatch || tsMatch;
    });
  }, [logs, outcomeFilter, searchQuery, monitorSlowThresholdMs]);

  useEffect(() => {
    setPage(1);
  }, [monitorId, isMaximized, outcomeFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const visibleRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredLogs.slice(start, start + pageSize);
  }, [filteredLogs, safePage, pageSize]);

  useEffect(() => {
    const el = tbodyRef.current;
    if (!el) return;
    if (firstMountRef.current) {
      firstMountRef.current = false;
      return;
    }
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { opacity: 0.35, y: 6 },
      { opacity: 1, y: 0, duration: 0.24, ease: 'power2.out' }
    );
  }, [safePage, monitorId, filteredLogs.length]);

  if (!selectedMonitor) return null;

  if (logs.length === 0) {
    return (
      <div
        className={`${
          isMaximized ? 'flex-1 min-h-[340px]' : 'h-[180px]'
        } rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4`}
      >
        <p className="font-satoshi text-sm font-bold text-zinc-200">
          No check logs recorded yet
        </p>
        <p className="font-satoshi text-xs font-medium text-zinc-400">
          Trigger Probe Now to capture status code, latency, and socket diagnostics.
        </p>
      </div>
    );
  }

  return (
    <div className={isMaximized ? 'flex-1 flex flex-col justify-between gap-4 min-h-0' : 'space-y-3'}>
      {/* Outcome & HTTP/Error Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <FilterPillGroup<OutcomeFilter>
          ariaLabel="Filter check outcomes"
          surfaceMode={surfaceMode}
          value={outcomeFilter}
          onChange={setOutcomeFilter}
          options={[
            { value: 'ALL', label: 'ALL', count: outcomeCounts.ALL },
            { value: 'UP', label: 'UP', count: outcomeCounts.UP },
            { value: 'SLOW', label: 'SLOW', count: outcomeCounts.SLOW },
            { value: 'DOWN', label: 'DOWN', count: outcomeCounts.DOWN },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-[220px]">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <HugeiconsIcon
              icon={Search01Icon}
              size={13}
              strokeWidth={2}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter HTTP code or error..."
              aria-label="Filter check log by HTTP code or error text"
              className={`w-full rounded-xl border pl-8 pr-3 py-1.5 font-satoshi text-xs font-medium text-zinc-100 placeholder:text-zinc-500 outline-none focus:border-purple-400 ${
                surfaceMode === 'glass'
                  ? 'bg-white/[0.08] backdrop-blur-md border-white/20'
                  : 'bg-[#0d0c11] border-white/10'
              }`}
            />
          </div>

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#7536DF]/20 hover:bg-[#7536DF]/35 border border-[#7536DF]/50 text-purple-100 font-satoshi text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <HugeiconsIcon icon={Download01Icon} size={13} strokeWidth={2.2} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <TelemetryExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        initialDataset="checks"
        initialMonitorId={selectedMonitor.id}
      />

      {filteredLogs.length === 0 ? (
        <div className="h-[160px] rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4">
          <p className="font-satoshi text-sm font-bold text-zinc-200">
            No matching check logs
          </p>
          <p className="font-satoshi text-xs font-medium text-zinc-400">
            Clear your search query or switch outcome filter back to ALL.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/35">
          <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.04] font-satoshi text-zinc-200 text-xs font-bold uppercase tracking-wider">
                <th className="py-2.5 px-3.5 whitespace-nowrap">Timestamp</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Status</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">HTTP Code</th>
                <th className="py-2.5 px-3.5 whitespace-nowrap">Latency</th>
                {isMaximized && (
                  <th className="py-2.5 px-3.5 whitespace-nowrap">DNS / TLS / TTFB</th>
                )}
                <th className="py-2.5 px-3.5 whitespace-nowrap">Error</th>
              </tr>
            </thead>
            <tbody ref={tbodyRef} className="divide-y divide-white/[0.06]">
              {visibleRows.map((row) => {
                const outcome = classifyRow(row);
                const isFailure = outcome === 'DOWN';
                const isSlow = outcome === 'SLOW';

                const rowTint = isFailure
                  ? 'bg-rose-500/[0.10] hover:bg-rose-500/[0.15] border-l-2 border-l-rose-500'
                  : isSlow
                    ? 'bg-amber-500/[0.09] hover:bg-amber-500/[0.14] border-l-2 border-l-amber-400'
                    : 'bg-emerald-500/[0.04] hover:bg-emerald-500/[0.08] border-l-2 border-l-emerald-500/70';

                const statusPill = isFailure
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  : isSlow
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';

                const effectiveStatus = isFailure ? 'FAIL' : isSlow ? 'SLOW' : 'OK';
                const timingSummary = isMaximized ? rawTimingByCheckId.get(row.id) : undefined;

                return (
                  <tr key={row.id} className={`transition-colors ${rowTint}`}>
                    <td className="py-2.5 px-3.5 text-zinc-200 whitespace-nowrap font-medium">
                      {row.timestamp}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${statusPill}`}
                      >
                        {effectiveStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      {row.httpCode !== null ? (
                        <span
                          className={
                            row.httpCode >= 400
                              ? 'text-rose-300 font-bold'
                              : 'text-zinc-100 font-semibold'
                          }
                        >
                          {row.httpCode}
                        </span>
                      ) : (
                        <span className="text-rose-400 font-bold">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span
                        className={
                          isFailure
                            ? 'text-rose-300 font-bold'
                            : isSlow
                              ? 'text-amber-300 font-bold'
                              : 'text-zinc-100 font-semibold'
                        }
                      >
                        {row.latencyMs}ms
                      </span>
                    </td>
                    {isMaximized && (
                      <td className="py-2.5 px-3.5 text-zinc-300 whitespace-nowrap">
                        {timingSummary
                          ? `${timingSummary.dnsMs} / ${timingSummary.tlsMs} / ${timingSummary.ttfbMs}ms`
                          : '—'}
                      </td>
                    )}
                    <td className="py-2.5 px-3.5">
                      <span
                        className={
                          isFailure
                            ? 'text-rose-200 font-semibold'
                            : isSlow
                              ? 'text-amber-200 font-medium'
                              : 'text-zinc-400'
                        }
                      >
                        {row.error}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between font-satoshi font-semibold text-xs text-zinc-300">
        <span className="tabular-nums">
          {filteredLogs.length === 0
            ? 'Showing 0 of 0 matching checks'
            : `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(
                safePage * pageSize,
                filteredLogs.length
              )} of ${filteredLogs.length} checks`}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-zinc-100 font-bold disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={13} strokeWidth={2} />
            <span>Prev</span>
          </button>
          <span className="px-2 text-white font-bold tabular-nums">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-zinc-100 font-bold disabled:opacity-30 cursor-pointer disabled:cursor-default"
          >
            <span>Next</span>
            <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
}
