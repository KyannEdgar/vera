'use client';

import React, { useMemo, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Activity01Icon,
  AlertDiamondIcon,
  Analytics01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Download01Icon,
  Globe02Icon,
} from '@hugeicons/core-free-icons';
import { useDashboard } from '@/components/dashboard/dashboard-context';
import {
  CustomizableBentoGrid,
  type DashboardBentoTool,
} from '@/components/dashboard/customizable-bento-grid';
import { LatencyRangeControls } from '@/components/dashboard/latency-chart-tool';
import { FilterPillGroup, FilterSelect } from '@/components/dashboard/filter-controls';
import { TelemetryExportTool } from '@/components/dashboard/telemetry-export-tool';
import { computeAnalyticsFromRealData } from '@/components/dashboard/telemetry-data';

type HealthStatusFilter = 'ALL' | 'UP' | 'DEGRADED' | 'DOWN';
type EndpointViewMode = 'slowest' | 'failing';

export default function AnalyticsPage() {
  const {
    monitors,
    allChecksByMonitorId,
    incidents,
    timeRange,
    selectMonitorById,
    hiddenTools,
    surfaceMode,
  } = useDashboard();

  const [monitorFilter, setMonitorFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<HealthStatusFilter>('ALL');
  const [endpointViewMode, setEndpointViewMode] = useState<EndpointViewMode>('slowest');

  const filteredMonitors = useMemo(() => {
    return monitors.filter((m) => {
      if (monitorFilter !== 'ALL' && m.id !== monitorFilter) return false;
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
      return true;
    });
  }, [monitors, monitorFilter, statusFilter]);

  const filteredMonitorIds = useMemo(
    () => new Set(filteredMonitors.map((m) => m.id)),
    [filteredMonitors]
  );

  const filteredIncidents = useMemo(
    () => incidents.filter((inc) => filteredMonitorIds.has(inc.monitorId)),
    [incidents, filteredMonitorIds]
  );

  const analytics = useMemo(
    () => computeAnalyticsFromRealData(filteredMonitors, allChecksByMonitorId, timeRange),
    [filteredMonitors, allChecksByMonitorId, timeRange]
  );

  const incidentSummary = useMemo(() => {
    const active = filteredIncidents.filter((i) => i.status !== 'RESOLVED').length;
    const resolved = filteredIncidents.filter((i) => i.status === 'RESOLVED');
    let totalDurationMs = 0;
    let durationCount = 0;
    for (const inc of resolved) {
      if (inc.endedAtUtc) {
        const start = Date.parse(inc.startedAtUtc);
        const end = Date.parse(inc.endedAtUtc);
        if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
          totalDurationMs += end - start;
          durationCount += 1;
        }
      }
    }
    const mttrMins =
      durationCount > 0 ? Math.max(1, Math.round(totalDurationMs / durationCount / 60_000)) : null;

    return {
      active,
      resolved: resolved.length,
      mttrMins,
    };
  }, [filteredIncidents]);

  const monitorOptions = useMemo(
    () => [
      { value: 'ALL', label: `All Monitors (${monitors.length})` },
      ...monitors.map((m) => ({ value: m.id, label: m.name })),
    ],
    [monitors]
  );

  const tools: DashboardBentoTool[] = useMemo(() => {
    const distHidden = Boolean(hiddenTools['status-code-distribution']);
    const compHidden = Boolean(hiddenTools['multi-monitor-latency']);
    const phaseHidden = Boolean(hiddenTools['phase-latency-bottleneck']);
    const slowestHidden = Boolean(hiddenTools['slowest-error-endpoints']);

    const { slaOverview, phaseBreakdown, endpointRiskRows } = analytics;
    const phaseRows = [
      { label: 'DNS Lookup', ms: phaseBreakdown.avgDnsMs, color: 'bg-cyan-400', text: 'text-cyan-300' },
      { label: 'TCP Connect', ms: phaseBreakdown.avgTcpMs, color: 'bg-blue-400', text: 'text-blue-300' },
      { label: 'TLS Handshake', ms: phaseBreakdown.avgTlsMs, color: 'bg-purple-400', text: 'text-purple-300' },
      { label: 'TTFB', ms: phaseBreakdown.avgTtfbMs, color: 'bg-emerald-400', text: 'text-emerald-300' },
    ];
    const phaseSumMs = Math.max(1, phaseBreakdown.avgTotalMs ?? 1);

    const failingEndpoints = endpointRiskRows.filter(
      (row) => row.failedCount > 0 || row.errorRatePct > 0 || row.status === 'DOWN'
    );
    const slowestEndpoints = [...endpointRiskRows].sort(
      (a, b) => (b.p95Ms ?? b.p50Ms ?? -1) - (a.p95Ms ?? a.p50Ms ?? -1)
    );
    const displayedEndpoints =
      endpointViewMode === 'failing' ? failingEndpoints : slowestEndpoints;

    const failedSublabel =
      slaOverview.totalProbes === 0
        ? `No checks in ${timeRange}`
        : slaOverview.failedProbes === 0
          ? `No outages in ${timeRange}`
          : `${((slaOverview.failedProbes / slaOverview.totalProbes) * 100).toFixed(1)}% failed in ${timeRange}`;

    const recoveryHeadline =
      incidentSummary.mttrMins !== null
        ? `${incidentSummary.mttrMins}m`
        : incidentSummary.active > 0
          ? `${incidentSummary.active} Active`
          : 'No Outages';
    const recoverySublabel =
      incidentSummary.resolved > 0
        ? `${incidentSummary.resolved} resolved incident${incidentSummary.resolved === 1 ? '' : 's'}`
        : incidentSummary.active > 0
          ? 'Ongoing incident recovery'
          : 'All services running smoothly';

    return [
      {
        id: 'sla-reliability-overview',
        title: `Uptime & Reliability (${timeRange})`,
        icon: <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12',
        renderBody: () => (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 font-satoshi tabular-nums">
            <div className="rounded-xl bg-black/35 border border-white/10 p-3.5 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Uptime
              </div>
              <div
                className={`text-2xl font-extrabold ${
                  slaOverview.uptimePct === null
                    ? 'text-zinc-400'
                    : slaOverview.uptimePct >= 99.5
                      ? 'text-emerald-300'
                      : slaOverview.uptimePct >= 95
                        ? 'text-amber-300'
                        : 'text-rose-300'
                }`}
              >
                {slaOverview.uptimePct !== null ? `${slaOverview.uptimePct.toFixed(1)}%` : '—'}
              </div>
              <div className="text-xs text-zinc-400">
                {slaOverview.totalProbes > 0
                  ? `${slaOverview.successfulProbes.toLocaleString()} of ${slaOverview.totalProbes.toLocaleString()} checks passed`
                  : `No checks in ${timeRange}`}
              </div>
            </div>

            <div className="rounded-xl bg-black/35 border border-white/10 p-3.5 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Average Speed
              </div>
              <div className="text-2xl font-extrabold text-cyan-300">
                {slaOverview.avgLatencyMs !== null ? `${slaOverview.avgLatencyMs}ms` : '—'}
              </div>
              <div className="text-xs text-zinc-400">
                {slaOverview.degradedProbes > 0
                  ? `${slaOverview.degradedProbes} slower than target`
                  : 'Typical response time'}
              </div>
            </div>

            <div className="rounded-xl bg-black/35 border border-white/10 p-3.5 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Failed Checks
              </div>
              <div
                className={`text-2xl font-extrabold ${
                  slaOverview.failedProbes > 0 ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                {slaOverview.failedProbes.toLocaleString()}
              </div>
              <div className="text-xs text-zinc-400">{failedSublabel}</div>
            </div>

            <div className="rounded-xl bg-black/35 border border-white/10 p-3.5 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Avg Recovery Time
              </div>
              <div
                className={`text-2xl font-extrabold ${
                  incidentSummary.active > 0 ? 'text-rose-300' : 'text-white'
                }`}
              >
                {recoveryHeadline}
              </div>
              <div className="text-xs text-zinc-400">{recoverySublabel}</div>
            </div>
          </div>
        ),
      },
      {
        id: 'multi-monitor-latency',
        title: `Multi-Monitor Latency Comparison (${timeRange})`,
        icon: <HugeiconsIcon icon={Analytics01Icon} size={15} strokeWidth={2} />,
        spanClassName: distHidden ? 'col-span-12' : 'col-span-12 lg:col-span-7',
        renderBody: (isMaximized?: boolean) =>
          analytics.comparisonRows.length === 0 ? (
            <div
              className={`${
                isMaximized ? 'min-h-[340px]' : 'h-[180px]'
              } rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4`}
            >
              <p className="font-satoshi text-sm font-bold text-zinc-200">
                No monitors match the current filter
              </p>
              <p className="font-satoshi text-xs font-medium text-zinc-400">
                Adjust monitor or status filters to inspect cross-service speed.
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
        id: 'phase-latency-bottleneck',
        title: `Phase Latency Bottleneck Breakdown (${timeRange})`,
        icon: <HugeiconsIcon icon={Clock01Icon} size={15} strokeWidth={2} />,
        spanClassName: slowestHidden ? 'col-span-12' : 'col-span-12 lg:col-span-6',
        renderBody: () =>
          phaseBreakdown.sampleCount === 0 ? (
            <div className="h-[180px] rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4">
              <p className="font-satoshi text-sm font-bold text-zinc-200">
                No handshake phase timings in {timeRange}
              </p>
              <p className="font-satoshi text-xs font-medium text-zinc-400">
                DNS, TCP, TLS, and TTFB averages appear after probes finish.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5 font-satoshi text-xs font-semibold tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-zinc-300">
                  Across {phaseBreakdown.sampleCount.toLocaleString()} timed checks
                </span>
                {phaseBreakdown.dominantPhase && (
                  <span className="px-2 py-0.5 rounded border border-purple-400/40 bg-purple-500/15 text-purple-200 font-bold">
                    Slowest phase: {phaseBreakdown.dominantPhase}
                  </span>
                )}
              </div>

              <div className="w-full h-3.5 rounded-full bg-white/[0.06] overflow-hidden flex gap-0.5 p-0.5">
                {phaseRows.map((phase) =>
                  phase.ms !== null && phase.ms > 0 ? (
                    <div
                      key={phase.label}
                      title={`${phase.label}: ${phase.ms}ms`}
                      className={`h-full rounded-full ${phase.color}`}
                      style={{ width: `${Math.max(4, Math.round((phase.ms / phaseSumMs) * 100))}%` }}
                    />
                  ) : null
                )}
              </div>

              <div className="space-y-2">
                {phaseRows.map((phase) => {
                  const pct = phase.ms !== null ? Math.round((phase.ms / phaseSumMs) * 100) : 0;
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
                        <span className="text-zinc-400">{phase.ms !== null ? `${pct}%` : '—'}</span>
                        <span className={`font-bold ${phase.text}`}>
                          {phase.ms !== null ? `${phase.ms}ms` : '—'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ),
      },
      {
        id: 'slowest-error-endpoints',
        title: `Endpoint Speed & Health (${timeRange})`,
        icon: <HugeiconsIcon icon={AlertDiamondIcon} size={15} strokeWidth={2} />,
        spanClassName: phaseHidden ? 'col-span-12' : 'col-span-12 lg:col-span-6',
        headerActions: (
          <FilterPillGroup<EndpointViewMode>
            ariaLabel="Toggle slowest or failing endpoints"
            surfaceMode={surfaceMode}
            value={endpointViewMode}
            onChange={setEndpointViewMode}
            options={[
              { value: 'slowest', label: 'Slowest', count: slowestEndpoints.length },
              { value: 'failing', label: 'Failing', count: failingEndpoints.length },
            ]}
          />
        ),
        renderBody: () => {
          if (endpointRiskRows.length === 0) {
            return (
              <div className="h-[180px] rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4">
                <p className="font-satoshi text-sm font-bold text-zinc-200">
                  No endpoints match active filters
                </p>
                <p className="font-satoshi text-xs font-medium text-zinc-400">
                  Reset Monitor or Status filters in the toolbar to compare endpoints.
                </p>
              </div>
            );
          }

          if (endpointViewMode === 'failing' && displayedEndpoints.length === 0) {
            return (
              <div className="h-[180px] rounded-xl bg-emerald-500/[0.06] border border-emerald-500/30 flex flex-col items-center justify-center gap-1.5 text-center px-4">
                <p className="font-satoshi text-sm font-bold text-emerald-300">
                  All endpoints healthy — 0 errors
                </p>
                <p className="font-satoshi text-xs font-medium text-zinc-300">
                  Zero failed checks across {endpointRiskRows.length} monitored service
                  {endpointRiskRows.length === 1 ? '' : 's'} in {timeRange}.
                </p>
              </div>
            );
          }

          return (
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/35">
              <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.04] font-satoshi text-zinc-200 text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-2 px-3">Endpoint</th>
                    <th className="py-2 px-3">Health</th>
                    <th className="py-2 px-3">Checks</th>
                    <th className="py-2 px-3">Errors</th>
                    <th className="py-2 px-3">Median</th>
                    <th className="py-2 px-3">Slowest 5%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {displayedEndpoints.map((row) => {
                    const hasErrors = row.failedCount > 0 || row.errorRatePct > 0 || row.status === 'DOWN';
                    const isSlow = !hasErrors && row.status === 'DEGRADED';
                    const badgeLabel = hasErrors
                      ? 'Issues'
                      : isSlow
                        ? 'Slow'
                        : row.status === 'PENDING'
                          ? 'Pending'
                          : 'Healthy';
                    const badgeClass = hasErrors
                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                      : isSlow
                        ? 'bg-amber-500/20 border-amber-400/40 text-amber-300'
                        : row.status === 'PENDING'
                          ? 'bg-zinc-500/20 border-zinc-400/40 text-zinc-300'
                          : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300';

                    return (
                      <tr
                        key={row.id}
                        onClick={() => selectMonitorById(row.id)}
                        className="hover:bg-white/[0.04] transition-colors cursor-pointer"
                      >
                        <td className="py-2 px-3 max-w-[190px]">
                          <div className="font-satoshi font-bold text-white truncate">{row.name}</div>
                          <div className="text-[11px] text-zinc-400 truncate">{row.url}</div>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${badgeClass}`}>
                            {badgeLabel}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-zinc-200 whitespace-nowrap">{row.probeCount}</td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`font-bold ${
                              hasErrors ? 'text-rose-300' : 'text-emerald-300'
                            }`}
                          >
                            {row.errorRatePct === 0 ? '0%' : `${row.errorRatePct.toFixed(1)}%`}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-cyan-300 whitespace-nowrap">
                          {row.p50Ms !== null ? `${row.p50Ms}ms` : '—'}
                        </td>
                        <td className="py-2 px-3 text-purple-300 font-bold whitespace-nowrap">
                          {row.p95Ms !== null ? `${row.p95Ms}ms` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        },
      },
      {
        id: 'regional-edge-health',
        title: 'Regional Telemetry (ap-southeast-1)',
        icon: <HugeiconsIcon icon={Globe02Icon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12',
        renderBody: () =>
          !analytics.workerTelemetry ? (
            <div className="h-[150px] rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4">
              <p className="font-satoshi text-sm font-bold text-zinc-200">
                No regional phase metrics in {timeRange}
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
                    <th className="py-2.5 px-3.5">Region</th>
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
      {
        id: 'telemetry-export',
        title: 'Export Telemetry (CSV)',
        icon: <HugeiconsIcon icon={Download01Icon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12',
        renderBody: () => <TelemetryExportTool />,
      },
    ];
  }, [
    analytics,
    incidentSummary,
    timeRange,
    selectMonitorById,
    hiddenTools,
    endpointViewMode,
    surfaceMode,
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-satoshi text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Analytics
        </h1>
      </div>

      <CustomizableBentoGrid
        section="analytics"
        tools={tools}
        toolbarLeft={
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              ariaLabel="Filter analytics by monitor"
              value={monitorFilter}
              onChange={setMonitorFilter}
              options={monitorOptions}
              surfaceMode={surfaceMode}
            />
            <FilterPillGroup<HealthStatusFilter>
              ariaLabel="Filter analytics by health status"
              surfaceMode={surfaceMode}
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'ALL', label: 'ALL' },
                { value: 'UP', label: 'UP' },
                { value: 'DEGRADED', label: 'DEGRADED' },
                { value: 'DOWN', label: 'DOWN' },
              ]}
            />
            <LatencyRangeControls />
          </div>
        }
      />
    </div>
  );
}
