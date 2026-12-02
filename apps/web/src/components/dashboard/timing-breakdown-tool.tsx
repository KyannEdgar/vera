'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { useDashboard } from './dashboard-context';
import { formatUtcStamp } from './telemetry-data';

const SAMPLES_PAGE_SIZE = 50;

export function TimingBreakdownTool({ isMaximized = false }: { isMaximized?: boolean }) {
  const { selectedMonitor, allChecksByMonitorId, inspectedCheck, setInspectedCheck } =
    useDashboard();
  const [samplesPage, setSamplesPage] = useState(1);

  const monitorId = selectedMonitor?.id ?? '';
  const historicalChecks = useMemo(() => {
    if (!monitorId) return [];
    const list = allChecksByMonitorId[monitorId] ?? [];
    return [...list].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  }, [allChecksByMonitorId, monitorId]);

  useEffect(() => {
    setSamplesPage(1);
  }, [monitorId, isMaximized]);

  if (!selectedMonitor) return null;

  const isInspectingThisMonitor =
    inspectedCheck !== null && inspectedCheck.monitorId === selectedMonitor.id;
  const activeTiming = isInspectingThisMonitor ? inspectedCheck.timing : selectedMonitor.timing;

  const phases = activeTiming
    ? [
        { label: 'DNS Lookup', ms: activeTiming.dnsMs, color: 'bg-cyan-400', text: 'text-cyan-300' },
        { label: 'TCP Connect', ms: activeTiming.tcpMs, color: 'bg-blue-400', text: 'text-blue-300' },
        { label: 'TLS Handshake', ms: activeTiming.tlsMs, color: 'bg-purple-400', text: 'text-purple-300' },
        {
          label: 'TTFB',
          ms: activeTiming.ttfbMs,
          color: activeTiming.ttfbMs >= 400 ? 'bg-amber-400' : 'bg-emerald-400',
          text: activeTiming.ttfbMs >= 400 ? 'text-amber-300' : 'text-emerald-300',
        },
      ]
    : [];

  const total = activeTiming
    ? Math.max(1, activeTiming.dnsMs + activeTiming.tcpMs + activeTiming.tlsMs + activeTiming.ttfbMs)
    : 0;

  const totalSamplePages = Math.max(1, Math.ceil(historicalChecks.length / SAMPLES_PAGE_SIZE));
  const safeSamplePage = Math.min(samplesPage, totalSamplePages);
  const sampleStart = (safeSamplePage - 1) * SAMPLES_PAGE_SIZE;
  const visibleHistoricalChecks = historicalChecks.slice(
    sampleStart,
    sampleStart + SAMPLES_PAGE_SIZE
  );

  return (
    <div
      className={`font-satoshi text-xs sm:text-sm font-semibold tabular-nums ${
        isMaximized
          ? 'flex-1 flex flex-col gap-5 max-w-4xl mx-auto w-full min-h-0'
          : 'space-y-4'
      }`}
    >
      {/* Pinned Sample Indicator (shown only when a sample is explicitly pinned) */}
      {isInspectingThisMonitor && inspectedCheck.pinned && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/45 border border-white/10 px-3 py-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded border text-[10px] font-extrabold shrink-0 bg-cyan-500/20 border-cyan-400/50 text-cyan-200">
              Pinned
            </span>
            <span className="font-mono text-[11px] text-zinc-200 truncate">
              {inspectedCheck.timestamp}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setInspectedCheck(null)}
            className="px-2 py-0.5 rounded-md bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-zinc-100 text-[11px] font-bold cursor-pointer transition-colors"
          >
            Unpin
          </button>
        </div>
      )}

      {!activeTiming ? (
        <div
          className={`${
            isMaximized ? 'min-h-[180px]' : 'h-[140px]'
          } rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4`}
        >
          <p className="font-satoshi text-sm font-bold text-zinc-200">
            {isInspectingThisMonitor
              ? `No timing phases captured for probe (${inspectedCheck.status})`
              : 'Awaiting first probe sample'}
          </p>
          <p className="font-satoshi text-xs font-medium text-zinc-400">
            {isInspectingThisMonitor
              ? `Reported total latency: ${inspectedCheck.latencyMs}ms.`
              : 'DNS, TCP, TLS, and TTFB timings populate after first handshake.'}
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300">Request Waterfall</span>
              <span className="font-bold text-white">{total}ms total</span>
            </div>
            <div className="w-full h-3.5 rounded-full bg-white/[0.06] overflow-hidden flex gap-0.5 p-0.5">
              {phases.map((p) => (
                <div
                  key={p.label}
                  title={`${p.label}: ${p.ms}ms`}
                  className={`h-full rounded-full ${p.color}`}
                  style={{ width: `${Math.max(4, Math.round((p.ms / total) * 100))}%` }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {phases.map((phase) => {
              const pct = Math.round((phase.ms / total) * 100);
              return (
                <div
                  key={phase.label}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/35 border border-white/10"
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`h-2 w-2 rounded-full ${phase.color}`} />
                    <span className="text-zinc-200">{phase.label}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-zinc-400 text-xs">{pct}%</span>
                    <span className={`font-bold ${phase.text}`}>{phase.ms}ms</span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {isMaximized && (
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <h4 className="font-bold text-zinc-200 uppercase tracking-wider text-[11px]">
              Historical Timing Samples ({historicalChecks.length.toLocaleString()})
            </h4>
            <span className="text-zinc-400">Click any row to inspect & pin</span>
          </div>
          {historicalChecks.length === 0 ? (
            <div className="rounded-xl bg-black/35 border border-dashed border-white/15 py-6 text-center text-xs text-zinc-400">
              No historical checks available yet.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto max-h-[300px] overflow-y-auto rounded-xl border border-white/10 bg-black/35">
                <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
                  <thead className="sticky top-0 bg-[#12101a] z-10">
                    <tr className="border-b border-white/10 font-satoshi text-zinc-200 text-[11px] font-bold uppercase tracking-wider">
                      <th className="py-2 px-3">Timestamp</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">DNS</th>
                      <th className="py-2 px-3">TCP</th>
                      <th className="py-2 px-3">TLS</th>
                      <th className="py-2 px-3">TTFB</th>
                      <th className="py-2 px-3">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {visibleHistoricalChecks.map((check) => {
                      const formattedTs = formatUtcStamp(check.timestamp);
                      const isRowSelected =
                        isInspectingThisMonitor &&
                        inspectedCheck.pinned &&
                        ((inspectedCheck.checkId && inspectedCheck.checkId === check.checkId) ||
                          inspectedCheck.isoTimestamp === check.timestamp);
                      const rowTiming = check.timing ?? null;
                      const phaseSum = rowTiming
                        ? rowTiming.dnsMs + rowTiming.tcpMs + rowTiming.tlsMs + rowTiming.ttfbMs
                        : check.latencyMs;

                      return (
                        <tr
                          key={check.checkId}
                          onClick={() => {
                            if (isRowSelected) {
                              setInspectedCheck(null);
                              return;
                            }
                            setInspectedCheck({
                              monitorId: selectedMonitor.id,
                              checkId: check.checkId,
                              timestamp: formattedTs,
                              isoTimestamp: check.timestamp,
                              status: check.status,
                              statusCode: check.statusCode ?? null,
                              latencyMs: check.latencyMs,
                              timing: rowTiming,
                              pinned: true,
                            });
                          }}
                          className={`cursor-pointer transition-colors ${
                            isRowSelected
                              ? 'bg-cyan-500/15 hover:bg-cyan-500/20'
                              : 'hover:bg-white/[0.05]'
                          }`}
                        >
                          <td className="py-2 px-3 text-zinc-200 whitespace-nowrap">{formattedTs}</td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            {(() => {
                              const isSlow =
                                check.status !== 'DOWN' &&
                                check.latencyMs >= selectedMonitor.slowThresholdMs;
                              const label = check.status === 'DOWN' ? 'DOWN' : isSlow ? 'SLOW' : check.status;
                              const badgeCls =
                                check.status === 'DOWN'
                                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                                  : isSlow
                                    ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                                    : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300';
                              return (
                                <span
                                  className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badgeCls}`}
                                >
                                  {label}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="py-2 px-3 text-cyan-300 whitespace-nowrap">
                            {rowTiming ? `${rowTiming.dnsMs}ms` : '—'}
                          </td>
                          <td className="py-2 px-3 text-blue-300 whitespace-nowrap">
                            {rowTiming ? `${rowTiming.tcpMs}ms` : '—'}
                          </td>
                          <td className="py-2 px-3 text-purple-300 whitespace-nowrap">
                            {rowTiming ? `${rowTiming.tlsMs}ms` : '—'}
                          </td>
                          <td className="py-2 px-3 text-emerald-300 whitespace-nowrap">
                            {rowTiming ? `${rowTiming.ttfbMs}ms` : '—'}
                          </td>
                          <td className="py-2 px-3 text-white font-bold whitespace-nowrap">
                            {phaseSum}ms
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalSamplePages > 1 && (
                <div className="flex items-center justify-between text-xs text-zinc-300 pt-1">
                  <span>
                    Showing {sampleStart + 1}–
                    {Math.min(sampleStart + SAMPLES_PAGE_SIZE, historicalChecks.length)} of{' '}
                    {historicalChecks.length.toLocaleString()} samples
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safeSamplePage <= 1}
                      onClick={() => setSamplesPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-zinc-100 font-bold disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    >
                      <HugeiconsIcon icon={ArrowLeft01Icon} size={13} strokeWidth={2} />
                      <span>Prev</span>
                    </button>
                    <span className="px-2 text-white font-bold">
                      {safeSamplePage} / {totalSamplePages}
                    </span>
                    <button
                      type="button"
                      disabled={safeSamplePage >= totalSamplePages}
                      onClick={() => setSamplesPage((p) => Math.min(totalSamplePages, p + 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-zinc-100 font-bold disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    >
                      <span>Next</span>
                      <HugeiconsIcon icon={ArrowRight01Icon} size={13} strokeWidth={2} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
