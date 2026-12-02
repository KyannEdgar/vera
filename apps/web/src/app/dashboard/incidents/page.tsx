'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Alert02Icon,
  AlertDiamondIcon,
  CheckmarkCircle02Icon,
  Download01Icon,
  ServerStack01Icon,
} from '@hugeicons/core-free-icons';
import { useDashboard } from '@/components/dashboard/dashboard-context';
import { SesVerificationBanner } from '@/components/dashboard/ses-verification-banner';
import { FilterPillGroup, FilterSelect } from '@/components/dashboard/filter-controls';
import {
  TelemetryExportModal,
  type ExportDataset,
} from '@/components/dashboard/telemetry-export-tool';
import {
  CustomizableBentoGrid,
  type DashboardBentoTool,
} from '@/components/dashboard/customizable-bento-grid';

type FilterMode = 'ALL' | 'OPEN' | 'RESOLVED';
type AlertStateFilter = 'ALL' | 'DELIVERED' | 'FAILED' | 'SIMULATED';

export default function IncidentsPage() {
  const {
    incidents,
    rootCauseBreakdown,
    alerts,
    monitors,
    updateIncidentStatus,
    hiddenTools,
    surfaceMode,
  } = useDashboard();
  const [filter, setFilter] = useState<FilterMode>('ALL');
  const [alertStateFilter, setAlertStateFilter] = useState<AlertStateFilter>('ALL');
  const [alertMonitorFilter, setAlertMonitorFilter] = useState<string>('ALL');
  const [exportConfig, setExportConfig] = useState<{
    dataset: ExportDataset;
    monitorId: string;
  } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const firstMountRef = useRef(true);

  const filteredIncidents = useMemo(() => {
    if (filter === 'OPEN') return incidents.filter((i) => i.status !== 'RESOLVED');
    if (filter === 'RESOLVED') return incidents.filter((i) => i.status === 'RESOLVED');
    return incidents;
  }, [incidents, filter]);

  const activeMonitorIds = useMemo(() => new Set(monitors.map((m) => m.id)), [monitors]);

  const activeAlerts = useMemo(
    () => alerts.filter((log) => activeMonitorIds.has(log.monitorId)),
    [alerts, activeMonitorIds]
  );

  useEffect(() => {
    if (alertMonitorFilter !== 'ALL' && !activeMonitorIds.has(alertMonitorFilter)) {
      setAlertMonitorFilter('ALL');
    }
  }, [alertMonitorFilter, activeMonitorIds]);

  const alertMonitorOptions = useMemo(() => {
    return [
      { value: 'ALL', label: `All Monitors` },
      ...monitors.map((m) => ({
        value: m.id,
        label: m.name,
      })),
    ];
  }, [monitors, activeAlerts.length]);

  const alertStateCounts = useMemo(() => {
    const counts = { ALL: activeAlerts.length, DELIVERED: 0, FAILED: 0, SIMULATED: 0 };
    for (const log of activeAlerts) {
      if (log.state === 'FAILED') counts.FAILED += 1;
      else if (log.state === 'SIMULATED') counts.SIMULATED += 1;
      else counts.DELIVERED += 1;
    }
    return counts;
  }, [activeAlerts]);

  const filteredAlerts = useMemo(() => {
    return activeAlerts.filter((log) => {
      if (alertMonitorFilter !== 'ALL' && log.monitorId !== alertMonitorFilter) return false;
      if (alertStateFilter === 'FAILED') return log.state === 'FAILED';
      if (alertStateFilter === 'SIMULATED') return log.state === 'SIMULATED';
      if (alertStateFilter === 'DELIVERED') {
        return log.state !== 'FAILED' && log.state !== 'SIMULATED';
      }
      return true;
    });
  }, [activeAlerts, alertMonitorFilter, alertStateFilter]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (firstMountRef.current) {
      firstMountRef.current = false;
      return;
    }
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { opacity: 0.4, y: 6 },
      { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }
    );
  }, [filter]);

  const tools: DashboardBentoTool[] = useMemo(() => {
    const breakdownHidden = Boolean(hiddenTools['root-cause-breakdown']);
    const timelineHidden = Boolean(hiddenTools['incident-timeline']);

    const exportBtnClass =
      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#7536DF]/20 hover:bg-[#7536DF]/35 border border-[#7536DF]/50 text-purple-100 font-satoshi text-[11px] font-bold transition-colors cursor-pointer';

    return [
      {
        id: 'incident-timeline',
        title: 'Active & Past Incident Timeline',
        icon: <HugeiconsIcon icon={Alert02Icon} size={15} strokeWidth={2} />,
        spanClassName: breakdownHidden ? 'col-span-12' : 'col-span-12 lg:col-span-8',
        headerActions: (
          <button
            type="button"
            onClick={() => setExportConfig({ dataset: 'incidents', monitorId: 'ALL' })}
            className={exportBtnClass}
          >
            <HugeiconsIcon icon={Download01Icon} size={12} strokeWidth={2.2} />
            <span>Export CSV</span>
          </button>
        ),
        renderBody: (isMaximized) =>
          filteredIncidents.length === 0 ? (
            <div
              ref={listRef}
              className={`${
                isMaximized ? 'min-h-[340px]' : 'h-[180px]'
              } rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4`}
            >
              <p className="font-satoshi text-sm font-bold text-zinc-200">
                No incidents recorded
              </p>
              <p className="font-satoshi text-xs font-medium text-zinc-400">
                {incidents.length === 0
                  ? 'All monitored endpoints are nominal with zero downtime events.'
                  : 'Switch filter to ALL to view resolved historical events.'}
              </p>
            </div>
          ) : (
            <div ref={listRef} className="space-y-2.5">
              {filteredIncidents.map((inc) => {
                const isResolved = inc.status === 'RESOLVED';
                const isAck = inc.status === 'ACKNOWLEDGED';
                const isCrit = inc.severity === 'CRITICAL';

                return (
                  <div
                    key={inc.id}
                    className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-satoshi text-xs ${
                      isResolved
                        ? 'bg-emerald-500/[0.04] border-white/10'
                        : isCrit
                          ? 'bg-rose-950/90 border-rose-500/60'
                          : 'bg-amber-500/[0.09] border-amber-400/40'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-zinc-300 font-bold">{inc.id}</span>
                        <span className="text-white font-bold text-sm">{inc.monitorName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase ${
                            isResolved
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                              : isAck
                                ? 'bg-purple-500/20 border-purple-400/40 text-purple-200'
                                : isCrit
                                  ? 'bg-rose-500/30 border-rose-400/60 text-rose-100'
                                  : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                          }`}
                        >
                          {inc.status}
                        </span>
                        <span className="text-zinc-300 font-semibold tabular-nums">
                          {inc.duration}
                        </span>
                      </div>

                      <p className="text-zinc-100 font-medium">{inc.cause}</p>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-zinc-300 tabular-nums">
                        <span>Started: {inc.startedAtUtc}</span>
                        {inc.endedAtUtc && <span>Ended: {inc.endedAtUtc}</span>}
                        <span>Region: {inc.region}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {inc.status === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={() => void updateIncidentStatus(inc.id, 'ACKNOWLEDGED')}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[11px] font-extrabold transition-colors cursor-pointer"
                        >
                          ACK
                        </button>
                      )}
                      {inc.status !== 'RESOLVED' ? (
                        <button
                          type="button"
                          onClick={() => void updateIncidentStatus(inc.id, 'RESOLVED')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-[11px] font-extrabold transition-colors cursor-pointer"
                        >
                          RESOLVE
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-400 text-xs font-bold px-2">
                          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} strokeWidth={2} />
                          <span>Closed</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ),
      },
      {
        id: 'root-cause-breakdown',
        title: 'Root Cause Breakdown',
        icon: <HugeiconsIcon icon={AlertDiamondIcon} size={15} strokeWidth={2} />,
        spanClassName: timelineHidden ? 'col-span-12' : 'col-span-12 lg:col-span-4',
        renderBody: () =>
          rootCauseBreakdown.length === 0 ? (
            <div className="h-[180px] rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4">
              <p className="font-satoshi text-sm font-bold text-zinc-200">No outages to analyze</p>
              <p className="font-satoshi text-xs font-medium text-zinc-400">
                Root causes aggregate automatically when incidents occur.
              </p>
            </div>
          ) : (
            <div className="space-y-4 font-satoshi text-xs font-semibold tabular-nums">
              {rootCauseBreakdown.map((item) => (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-100 truncate" title={item.label}>
                      {item.label}
                    </span>
                    <span className="text-white font-bold shrink-0">{item.count}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: `${Math.max(4, item.sharePct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>{item.code}</span>
                    <span>{item.sharePct}%</span>
                  </div>
                </div>
              ))}
            </div>
          ),
      },
      {
        id: 'alert-delivery-logs',
        title: 'Alert Delivery Logs (SQS / SES)',
        icon: <HugeiconsIcon icon={ServerStack01Icon} size={15} strokeWidth={2} />,
        spanClassName: 'col-span-12',
        headerActions: (
          <button
            type="button"
            onClick={() =>
              setExportConfig({ dataset: 'alerts', monitorId: alertMonitorFilter })
            }
            className={exportBtnClass}
          >
            <HugeiconsIcon icon={Download01Icon} size={12} strokeWidth={2.2} />
            <span>Export CSV</span>
          </button>
        ),
        renderBody: (isMaximized) => (
          <div className="space-y-3">
            <SesVerificationBanner />

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <FilterPillGroup<AlertStateFilter>
                ariaLabel="Filter alert delivery state"
                surfaceMode={surfaceMode}
                value={alertStateFilter}
                onChange={setAlertStateFilter}
                options={[
                  { value: 'ALL', label: 'ALL', count: alertStateCounts.ALL },
                  { value: 'DELIVERED', label: 'DELIVERED', count: alertStateCounts.DELIVERED },
                  { value: 'FAILED', label: 'FAILED', count: alertStateCounts.FAILED },
                  { value: 'SIMULATED', label: 'SIMULATED', count: alertStateCounts.SIMULATED },
                ]}
              />

              <FilterSelect
                ariaLabel="Filter alert delivery logs by monitor"
                surfaceMode={surfaceMode}
                value={alertMonitorFilter}
                onChange={setAlertMonitorFilter}
                options={alertMonitorOptions}
              />
            </div>

            {filteredAlerts.length === 0 ? (
              <div className="h-[160px] rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4">
                <p className="font-satoshi text-sm font-bold text-zinc-200">
                  {activeAlerts.length === 0
                    ? 'No alert deliveries recorded yet'
                    : 'No alert logs match active filters'}
                </p>
                <p className="font-satoshi text-xs font-medium text-zinc-400">
                  {activeAlerts.length === 0
                    ? 'SQS outage and recovery notifications appear here once dispatched.'
                    : 'Switch Delivery State or Monitor filters back to ALL.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/35">
                <table className="w-full text-left border-collapse font-mono text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-white/10 bg-white/[0.04] font-satoshi text-zinc-200 text-xs font-bold uppercase tracking-wider">
                      <th className="py-2.5 px-3.5">Timestamp</th>
                      <th className="py-2.5 px-3.5">Monitor</th>
                      <th className="py-2.5 px-3.5">Channel</th>
                      <th className="py-2.5 px-3.5">Recipients</th>
                      <th className="py-2.5 px-3.5">Trigger</th>
                      <th className="py-2.5 px-3.5">Delivery</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredAlerts.map((log) => (
                      <tr key={log.alertId} className="hover:bg-white/[0.03] transition-colors">
                        <td className="py-2.5 px-3.5 text-zinc-200 whitespace-nowrap align-top">
                          {log.timestamp.replace('T', ' ').slice(0, 19)} UTC
                        </td>
                        <td className="py-2.5 px-3.5 text-white font-satoshi font-bold whitespace-nowrap align-top">
                          {log.monitorName}
                        </td>
                        <td className="py-2.5 px-3.5 text-purple-300 font-semibold whitespace-nowrap align-top">
                          {log.channel}
                        </td>
                        <td className="py-2.5 px-3.5 text-zinc-300 whitespace-nowrap align-top">
                          {log.recipientEmails.length > 0 ? log.recipientEmails.join(', ') : '—'}
                        </td>
                        <td
                          className={`py-2.5 px-3.5 text-zinc-200 align-top ${
                            isMaximized
                              ? 'whitespace-normal break-words min-w-[280px] max-w-[520px]'
                              : 'whitespace-nowrap'
                          }`}
                        >
                          <div>{log.trigger}</div>
                          {log.errorReason && (
                            <div
                              className={`text-[11px] text-rose-300 font-satoshi font-medium ${
                                isMaximized
                                  ? 'whitespace-normal break-words leading-relaxed mt-0.5'
                                  : 'truncate max-w-[260px]'
                              }`}
                              title={isMaximized ? undefined : log.errorReason}
                            >
                              {log.errorReason}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 whitespace-nowrap align-top">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                              log.state === 'FAILED'
                                ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                                : log.state === 'SIMULATED'
                                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                                  : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                            }`}
                          >
                            {log.state} · {log.deliveryMs}ms
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ),
      },
    ];
  }, [
    filteredIncidents,
    incidents.length,
    rootCauseBreakdown,
    activeAlerts.length,
    filteredAlerts,
    alertStateFilter,
    alertStateCounts,
    alertMonitorFilter,
    alertMonitorOptions,
    surfaceMode,
    updateIncidentStatus,
    hiddenTools,
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-satoshi text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Incidents
        </h1>
      </div>

      <CustomizableBentoGrid
        section="incidents"
        tools={tools}
        toolbarExtra={
          <div
            className={`inline-flex items-center p-0.5 rounded-xl border ${
              surfaceMode === 'glass'
                ? 'bg-white/[0.08] backdrop-blur-md border-white/20'
                : 'bg-[#0d0c11] border-white/10'
            }`}
          >
            {(['ALL', 'OPEN', 'RESOLVED'] as FilterMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilter(mode)}
                className={`px-3 py-1 rounded-lg font-satoshi text-xs font-bold transition-colors cursor-pointer ${
                  filter === mode
                    ? 'bg-purple-500 text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        }
      />

      <TelemetryExportModal
        open={exportConfig !== null}
        onClose={() => setExportConfig(null)}
        initialDataset={exportConfig?.dataset ?? 'incidents'}
        initialMonitorId={exportConfig?.monitorId ?? 'ALL'}
      />
    </div>
  );
}
