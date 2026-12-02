'use client';

import React, { useMemo, useState } from 'react';
import { CHECK_RETENTION_DAYS } from '@vera/shared';
import { HugeiconsIcon } from '@hugeicons/react';
import { Calendar01Icon, Download01Icon } from '@hugeicons/core-free-icons';
import {
  fetchAllAlerts,
  fetchAllIncidents,
  fetchAllMonitorChecks,
} from '@/lib/api-client';
import {
  exportAlertsCsv,
  exportChecksCsv,
  exportIncidentsCsv,
  type CheckExportRow,
} from '@/lib/csv-export';
import { useDashboard } from './dashboard-context';
import { FilterPillGroup, FilterSelect } from './filter-controls';
import { ProbeModalShell } from './probe-modal-shell';

export type ExportDataset = 'checks' | 'incidents' | 'alerts';
type RangePreset = 'today' | '7d' | '30d' | 'custom';

interface TelemetryExportToolProps {
  initialDataset?: ExportDataset;
  initialMonitorId?: string;
}

function toUtcDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addUtcDays(base: Date, deltaDays: number): Date {
  const next = new Date(base);
  next.setUTCDate(next.getUTCDate() + deltaDays);
  return next;
}

export function TelemetryExportTool({
  initialDataset = 'checks',
  initialMonitorId = 'ALL',
}: TelemetryExportToolProps = {}) {
  const { monitors, surfaceMode } = useDashboard();
  const todayDate = useMemo(() => toUtcDateString(new Date()), []);
  const minDate = useMemo(
    () => toUtcDateString(addUtcDays(new Date(), -CHECK_RETENTION_DAYS)),
    []
  );

  const [dataset, setDataset] = useState<ExportDataset>(initialDataset);
  const [monitorFilter, setMonitorFilter] = useState<string>(initialMonitorId);
  const [preset, setPreset] = useState<RangePreset>('7d');
  const [fromDate, setFromDate] = useState<string>(() =>
    toUtcDateString(addUtcDays(new Date(), -7))
  );
  const [toDate, setToDate] = useState<string>(todayDate);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const monitorOptions = useMemo(
    () => [
      { value: 'ALL', label: `All Monitors (${monitors.length})` },
      ...monitors.map((m) => ({ value: m.id, label: m.name })),
    ],
    [monitors]
  );

  const applyPreset = (nextPreset: RangePreset) => {
    setPreset(nextPreset);
    setErrorMessage(null);
    setStatusMessage(null);
    if (nextPreset === 'today') {
      setFromDate(todayDate);
      setToDate(todayDate);
    } else if (nextPreset === '7d') {
      setFromDate(toUtcDateString(addUtcDays(new Date(), -7)));
      setToDate(todayDate);
    } else if (nextPreset === '30d') {
      setFromDate(minDate);
      setToDate(todayDate);
    }
  };

  const handleExport = async () => {
    if (!fromDate || !toDate) {
      setErrorMessage('Select both start and end dates.');
      return;
    }
    if (fromDate > toDate) {
      setErrorMessage('From Date must be earlier than or equal to To Date.');
      return;
    }

    const clampedFrom = fromDate < minDate ? minDate : fromDate;
    const clampedTo = toDate > todayDate ? todayDate : toDate;
    const fromIso = `${clampedFrom}T00:00:00.000Z`;
    const toIso = `${clampedTo}T23:59:59.999Z`;

    setIsExporting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const targetMonitors =
        monitorFilter === 'ALL'
          ? monitors
          : monitors.filter((m) => m.id === monitorFilter);

      if (dataset === 'checks') {
        const perMonitor = await Promise.all(
          targetMonitors.map(async (mon) => {
            const checks = await fetchAllMonitorChecks(mon.id, {
              from: fromIso,
              to: toIso,
            });
            return checks.map(
              (check): CheckExportRow => ({
                monitorName: mon.name,
                monitorUrl: mon.url,
                check,
              })
            );
          })
        );
        const rows = perMonitor
          .flat()
          .sort((a, b) => Date.parse(b.check.timestamp) - Date.parse(a.check.timestamp));
        exportChecksCsv(`vera-checks-${clampedFrom}-to-${clampedTo}.csv`, rows);
        setStatusMessage(`Exported ${rows.length.toLocaleString()} check log rows.`);
      } else if (dataset === 'incidents') {
        const allIncidents = await fetchAllIncidents({ from: fromIso, to: toIso });
        const allowedIds = new Set(targetMonitors.map((m) => m.id));
        const filtered = allIncidents
          .filter((inc) => allowedIds.has(inc.monitorId))
          .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
        exportIncidentsCsv(`vera-incidents-${clampedFrom}-to-${clampedTo}.csv`, filtered);
        setStatusMessage(`Exported ${filtered.length.toLocaleString()} incident rows.`);
      } else {
        const allAlerts = await fetchAllAlerts({ from: fromIso, to: toIso });
        const allowedIds = new Set(targetMonitors.map((m) => m.id));
        const filtered = allAlerts.filter((a) => allowedIds.has(a.monitorId));
        exportAlertsCsv(`vera-alerts-${clampedFrom}-to-${clampedTo}.csv`, filtered);
        setStatusMessage(`Exported ${filtered.length.toLocaleString()} alert delivery rows.`);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to export telemetry CSV.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const inputSurface =
    surfaceMode === 'glass'
      ? 'bg-white/[0.08] backdrop-blur-md border-white/20 text-white'
      : 'bg-[#0d0c11] border-white/15 text-white';

  return (
    <div className="space-y-4 font-satoshi text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <FilterPillGroup<ExportDataset>
            ariaLabel="Select CSV dataset"
            surfaceMode={surfaceMode}
            value={dataset}
            onChange={(val) => {
              setDataset(val);
              setStatusMessage(null);
              setErrorMessage(null);
            }}
            options={[
              { value: 'checks', label: 'Check Logs' },
              { value: 'incidents', label: 'Incidents' },
              { value: 'alerts', label: 'Alert Delivery Logs' },
            ]}
          />

          <FilterSelect
            ariaLabel="Filter CSV export by monitor"
            surfaceMode={surfaceMode}
            value={monitorFilter}
            onChange={(val) => {
              setMonitorFilter(val);
              setStatusMessage(null);
            }}
            options={monitorOptions}
          />
        </div>

        <FilterPillGroup<RangePreset>
          ariaLabel="Select export date range preset"
          surfaceMode={surfaceMode}
          value={preset}
          onChange={applyPreset}
          options={[
            { value: 'today', label: 'Today' },
            { value: '7d', label: 'Last 7 Days' },
            { value: '30d', label: 'Last 30 Days' },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-end rounded-xl bg-black/35 border border-white/10 p-3.5">
        <label className="space-y-1.5 block min-w-0 w-full">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
            <HugeiconsIcon icon={Calendar01Icon} size={13} strokeWidth={2} />
            <span>From Date</span>
          </span>
          <input
            type="date"
            min={minDate}
            max={todayDate}
            value={fromDate}
            onChange={(e) => {
              setPreset('custom');
              setFromDate(e.target.value);
              setStatusMessage(null);
              setErrorMessage(null);
            }}
            className={`block w-full min-w-0 max-w-full box-border appearance-none [color-scheme:dark] rounded-xl border px-3 py-2 font-mono text-xs font-semibold outline-none focus:border-[#7536DF] ${inputSurface}`}
          />
        </label>

        <label className="space-y-1.5 block min-w-0 w-full">
          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
            <HugeiconsIcon icon={Calendar01Icon} size={13} strokeWidth={2} />
            <span>To Date</span>
          </span>
          <input
            type="date"
            min={minDate}
            max={todayDate}
            value={toDate}
            onChange={(e) => {
              setPreset('custom');
              setToDate(e.target.value);
              setStatusMessage(null);
              setErrorMessage(null);
            }}
            className={`block w-full min-w-0 max-w-full box-border appearance-none [color-scheme:dark] rounded-xl border px-3 py-2 font-mono text-xs font-semibold outline-none focus:border-[#7536DF] ${inputSurface}`}
          />
        </label>

        <button
          type="button"
          disabled={isExporting || monitors.length === 0}
          onClick={() => void handleExport()}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7536DF] hover:bg-[#6528cf] disabled:opacity-45 px-4 py-2.5 font-satoshi text-xs font-extrabold text-white shadow-lg shadow-[#7536DF]/25 transition-all cursor-pointer disabled:cursor-not-allowed"
        >
          <HugeiconsIcon icon={Download01Icon} size={15} strokeWidth={2.2} />
          <span>{isExporting ? 'Fetching Full Range...' : 'Export CSV'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-zinc-400">
          Fetches all paginated records within your selected dates (up to 30-day retention).
        </span>
        {statusMessage && (
          <span className="font-bold text-emerald-300">{statusMessage}</span>
        )}
        {errorMessage && (
          <span className="font-bold text-rose-300">{errorMessage}</span>
        )}
      </div>
    </div>
  );
}

interface TelemetryExportModalProps {
  open: boolean;
  onClose: () => void;
  initialDataset?: ExportDataset;
  initialMonitorId?: string;
}

/**
 * Vera-themed React Bits SpotlightCard modal allowing users to pick dataset,
 * monitor, and date range before downloading telemetry CSV.
 */
export function TelemetryExportModal({
  open,
  onClose,
  initialDataset = 'checks',
  initialMonitorId = 'ALL',
}: TelemetryExportModalProps) {
  const { surfaceMode } = useDashboard();

  return (
    <ProbeModalShell
      open={open}
      onClose={onClose}
      surfaceMode={surfaceMode}
      title="Export Telemetry (CSV)"
      subtitle="Select dataset, monitor, and date range (up to 30-day retention)"
    >
      {() => (
        <TelemetryExportTool
          key={`${initialDataset}-${initialMonitorId}`}
          initialDataset={initialDataset}
          initialMonitorId={initialMonitorId}
        />
      )}
    </ProbeModalShell>
  );
}
