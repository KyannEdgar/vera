'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { useDashboard } from './dashboard-context';

export function CheckLogTool({ isMaximized = false }: { isMaximized?: boolean }) {
  const { selectedMonitor } = useDashboard();
  const [page, setPage] = useState(1);
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  const firstMountRef = useRef(true);

  const pageSize = isMaximized ? 14 : 8;
  const monitorId = selectedMonitor?.id ?? '';
  const monitorSlowThresholdMs = selectedMonitor?.slowThresholdMs ?? 400;
  const logs = selectedMonitor?.logs ?? [];

  useEffect(() => {
    setPage(1);
  }, [monitorId, isMaximized]);

  const totalPages = Math.max(1, Math.ceil(logs.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const visibleRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return logs.slice(start, start + pageSize);
  }, [logs, safePage, pageSize]);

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
  }, [safePage, monitorId, logs.length]);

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
      <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/35">
        <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
          <thead>
            <tr className="border-b border-white/10 bg-white/[0.04] font-satoshi text-zinc-200 text-xs font-bold uppercase tracking-wider">
              <th className="py-2.5 px-3.5 whitespace-nowrap">Timestamp</th>
              <th className="py-2.5 px-3.5 whitespace-nowrap">Status</th>
              <th className="py-2.5 px-3.5 whitespace-nowrap">HTTP Code</th>
              <th className="py-2.5 px-3.5 whitespace-nowrap">Latency</th>
              <th className="py-2.5 px-3.5 whitespace-nowrap">Error</th>
            </tr>
          </thead>
          <tbody ref={tbodyRef} className="divide-y divide-white/[0.06]">
            {visibleRows.map((row) => {
              const isFailure =
                row.status === 'DOWN' ||
                row.httpCode === null ||
                (row.httpCode !== null && row.httpCode >= 400);
              const isSlow =
                !isFailure &&
                (row.status === 'DEGRADED' || row.latencyMs >= monitorSlowThresholdMs);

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

      <div className="flex items-center justify-between font-satoshi font-semibold text-xs text-zinc-300">
        <span className="tabular-nums">
          Showing {(safePage - 1) * pageSize + 1}–
          {Math.min(safePage * pageSize, logs.length)} of {logs.length} checks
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
