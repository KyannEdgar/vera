'use client';

import React, { useMemo } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Activity01Icon,
  Analytics01Icon,
  Globe02Icon,
} from '@hugeicons/core-free-icons';
import { useDashboard } from '@/components/dashboard/dashboard-context';
import {
  CustomizableBentoGrid,
  type DashboardBentoTool,
} from '@/components/dashboard/customizable-bento-grid';
import { LatencyRangeControls } from '@/components/dashboard/latency-chart-tool';
import { computeAnalyticsFromRealData } from '@/components/dashboard/telemetry-data';

export default function AnalyticsPage() {
  const { monitors, allChecksByMonitorId, timeRange, selectMonitorById, hiddenTools } =
    useDashboard();

  const analytics = useMemo(
    () => computeAnalyticsFromRealData(monitors, allChecksByMonitorId, timeRange),
    [monitors, allChecksByMonitorId, timeRange]
  );

  const tools: DashboardBentoTool[] = useMemo(() => {
    const distHidden = Boolean(hiddenTools['status-code-distribution']);
    const compHidden = Boolean(hiddenTools['multi-monitor-latency']);

    return [
      {
        id: 'multi-monitor-latency',
        title: `Multi-Monitor Latency Comparison (${timeRange})`,
        icon: <HugeiconsIcon icon={Analytics01Icon} size={15} strokeWidth={2} />,
        spanClassName: distHidden ? 'col-span-12' : 'col-span-12 lg:col-span-7',
        headerActions: <LatencyRangeControls />,
        renderBody: (isMaximized) =>
          analytics.comparisonRows.length === 0 ? (
            <div
              className={`${
                isMaximized ? 'min-h-[340px]' : 'h-[180px]'
              } rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4`}
            >
              <p className="font-satoshi text-sm font-bold text-zinc-200">
                No monitor comparison samples yet
              </p>
              <p className="font-satoshi text-xs font-medium text-zinc-400">
                Create a probe and run a check to populate cross-service percentiles.
              </p>
            </div>
          ) : (
            <div className="space-y-4 font-satoshi text-xs font-semibold tabular-nums">
              <div className="flex items-center gap-5 text-xs text-zinc-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-cyan-400" />
                  <span>p50 median</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-purple-400" />
                  <span>p95 tail</span>
                </span>
              </div>

              <div className="space-y-3.5">
                {analytics.comparisonRows.map((row) => {
                  const p50Width =
                    row.p50 !== null
                      ? Math.max(4, Math.round((row.p50 / analytics.maxScale) * 100))
                      : 0;
                  const p95Width =
                    row.p95 !== null
                      ? Math.max(6, Math.round((row.p95 / analytics.maxScale) * 100))
                      : 0;

                  const badgeColor =
                    row.status === 'DOWN'
                      ? 'text-rose-300 border-rose-500/40 bg-rose-500/15'
                      : row.status === 'DEGRADED'
                        ? 'text-amber-300 border-amber-400/40 bg-amber-500/15'
                        : row.status === 'PENDING'
                          ? 'text-zinc-300 border-zinc-400/40 bg-zinc-500/15'
                          : 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15';

                  return (
                    <div
                      key={row.id}
                      onClick={() => selectMonitorById(row.id)}
                      className="rounded-xl bg-black/35 border border-white/10 hover:border-white/25 p-3 space-y-2 transition-colors cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{row.name}</span>
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-extrabold ${badgeColor}`}>
                            {row.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs">
                          <span className="text-cyan-300 font-bold">
                            p50 {row.p50 !== null ? `${row.p50}ms` : '—'}
                          </span>
                          <span className="text-purple-300 font-bold">
                            p95 {row.p95 !== null ? `${row.p95}ms` : '—'}
                          </span>
                          <span className="text-zinc-300">
                            peak {row.peak !== null ? `${row.peak}ms` : '—'}
                          </span>
                        </div>
                      </div>

                      {row.p50 !== null && row.p95 !== null ? (
                        <div className="space-y-1.5">
                          <div className="h-2 rounded-full bg-white/[0.05] overflow-hidden">
                            <div className="h-full rounded-full bg-cyan-400" style={{ width: `${p50Width}%` }} />
                          </div>
                          <div className="h-2 rounded-full bg-white/[0.05] overflow-hidden">
                            <div className="h-full rounded-full bg-purple-400" style={{ width: `${p95Width}%` }} />
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-zinc-400">Awaiting first probe sample</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ),
      },
      {
        id: 'status-code-distribution',
        title: `Status Code Distribution (${timeRange})`,
        icon: <HugeiconsIcon icon={Activity01Icon} size={15} strokeWidth={2} />,
        spanClassName: compHidden ? 'col-span-12' : 'col-span-12 lg:col-span-5',
        renderBody: () =>
          analytics.statusDistribution.length === 0 ? (
            <div className="h-[180px] rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4">
              <p className="font-satoshi text-sm font-bold text-zinc-200">
                No check responses recorded in {timeRange}
              </p>
              <p className="font-satoshi text-xs font-medium text-zinc-400">
                HTTP response status codes appear once probes execute.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5 font-satoshi text-xs font-semibold tabular-nums">
              {analytics.statusDistribution.map((bucket) => {
                const barColor =
                  bucket.tone === 'emerald'
                    ? 'bg-emerald-400'
                    : bucket.tone === 'cyan'
                      ? 'bg-cyan-400'
                      : bucket.tone === 'amber'
                        ? 'bg-amber-400'
                        : 'bg-rose-500';
                const textColor =
                  bucket.tone === 'emerald'
                    ? 'text-emerald-300'
                    : bucket.tone === 'cyan'
                      ? 'text-cyan-300'
                      : bucket.tone === 'amber'
                        ? 'text-amber-300'
                        : 'text-rose-300';

                return (
                  <div key={bucket.codeGroup} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-bold ${textColor}`}>{bucket.codeGroup}</span>
                      <span className="text-zinc-200 font-bold">
                        {bucket.count.toLocaleString()}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${bucket.count > 0 ? Math.max(3, bucket.pct) : 0}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>{bucket.label}</span>
                      <span>{bucket.pct.toFixed(1)}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ),
      },
      {
        id: 'regional-edge-health',
        title: 'Regional Worker Telemetry (ap-southeast-1)',
        icon: <HugeiconsIcon icon={Globe02Icon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12',
        renderBody: () =>
          !analytics.workerTelemetry ? (
            <div className="h-[150px] rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4">
              <p className="font-satoshi text-sm font-bold text-zinc-200">
                No worker phase metrics in {timeRange}
              </p>
              <p className="font-satoshi text-xs font-medium text-zinc-400">
                Measured DNS, TLS handshake, and TTFB timings populate after probes run.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/35">
              <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.04] font-satoshi text-zinc-200 text-xs font-bold uppercase tracking-wider">
                    <th className="py-2.5 px-3.5">Region Worker</th>
                    <th className="py-2.5 px-3.5">State</th>
                    <th className="py-2.5 px-3.5">Monitors</th>
                    <th className="py-2.5 px-3.5">Probes ({timeRange})</th>
                    <th className="py-2.5 px-3.5">Avg DNS</th>
                    <th className="py-2.5 px-3.5">Avg TLS</th>
                    <th className="py-2.5 px-3.5">Avg TTFB</th>
                    <th className="py-2.5 px-3.5">Failure Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  <tr
                    className={
                      analytics.workerTelemetry.status === 'DEGRADED'
                        ? 'bg-amber-500/[0.08] border-l-2 border-l-amber-400'
                        : 'bg-emerald-500/[0.03] border-l-2 border-l-emerald-500/70'
                    }
                  >
                    <td className="py-2.5 px-3.5 text-white font-bold whitespace-nowrap">
                      {analytics.workerTelemetry.region}
                    </td>
                    <td className="py-2.5 px-3.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                          analytics.workerTelemetry.status === 'DEGRADED'
                            ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                            : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        }`}
                      >
                        {analytics.workerTelemetry.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-zinc-200 whitespace-nowrap">
                      {analytics.workerTelemetry.activeMonitors}
                    </td>
                    <td className="py-2.5 px-3.5 text-zinc-200 whitespace-nowrap">
                      {analytics.workerTelemetry.sampleCount}
                    </td>
                    <td className="py-2.5 px-3.5 text-zinc-200 whitespace-nowrap">
                      {analytics.workerTelemetry.avgDnsMs !== null
                        ? `${analytics.workerTelemetry.avgDnsMs}ms`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3.5 text-zinc-200 whitespace-nowrap">
                      {analytics.workerTelemetry.avgTlsMs !== null
                        ? `${analytics.workerTelemetry.avgTlsMs}ms`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3.5 text-cyan-300 font-bold whitespace-nowrap">
                      {analytics.workerTelemetry.avgTtfbMs !== null
                        ? `${analytics.workerTelemetry.avgTtfbMs}ms`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3.5 text-zinc-200 whitespace-nowrap">
                      {analytics.workerTelemetry.errorRatePct.toFixed(2)}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          ),
      },
    ];
  }, [analytics, timeRange, selectMonitorById, hiddenTools]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-satoshi text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Analytics
        </h1>
      </div>

      <CustomizableBentoGrid section="analytics" tools={tools} />
    </div>
  );
}
