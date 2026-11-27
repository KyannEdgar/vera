import type {
  AlertDeliveryRecord,
  CheckLogRecord,
  FailureThreshold,
  IncidentRecord,
  MonitorRecord,
  TimingBreakdown,
  TlsInspection,
} from '@vera/shared';

export type MonitorStatus = 'UP' | 'DOWN' | 'DEGRADED' | 'PENDING';
export type TimeRange = '1h' | '24h' | '7d' | '30d';
export type DashboardSection = 'monitors' | 'incidents' | 'analytics' | 'settings';

export interface LatencyPoint {
  index: number;
  label: string;
  timestamp: string;
  isoTimestamp?: string;
  checkId?: string;
  p50: number;
  p95: number;
  incident?: boolean;
  note?: string;
}

export interface InspectedCheckSample {
  monitorId: string;
  checkId?: string;
  timestamp: string;
  isoTimestamp: string;
  status: MonitorStatus;
  statusCode?: number | null;
  latencyMs: number;
  timing: TimingBreakdownData | null;
  pinned: boolean;
}

export interface IncidentWindow {
  startIdx: number;
  endIdx: number;
  label: string;
  code: string;
}

export interface UptimeDay {
  date: string;
  uptimePct: number;
  incidents: number;
  state: 'green' | 'yellow' | 'red';
}

export interface CheckLogEntry {
  id: string;
  timestamp: string;
  status: MonitorStatus;
  httpCode: number | null;
  latencyMs: number;
  error: string;
}

export interface ActiveIncidentInfo {
  durationMinutes: number;
  startedAtUtc: string;
  httpCode: number | null;
  error: string;
}

export type TimingBreakdownData = TimingBreakdown;

export interface TlsHealthData extends Omit<TlsInspection, 'validTo'> {
  validTo?: string;
}

export interface HttpStatusWindowSummary {
  s2xx: number;
  s3xx: number;
  s4xx: number;
  s5xx: number;
}

export interface MonitorTelemetry {
  id: string;
  name: string;
  url: string;
  method: 'GET' | 'HEAD';
  intervalMinutes: number;
  timeoutMs: number;
  alertEnabled: boolean;
  alertEmails: string[];
  failureThreshold: FailureThreshold;
  slowThresholdMs: number;
  consecutiveFailures?: number;
  status: MonitorStatus;
  currentLatencyMs: number | null;
  lastCheckedText: string;
  incident?: ActiveIncidentInfo;
  timing: TimingBreakdownData | null;
  tlsHealth: TlsHealthData | null;
  httpSummary: Record<TimeRange, HttpStatusWindowSummary> | null;
  series: Record<
    TimeRange,
    {
      points: LatencyPoint[];
      incidentWindows: IncidentWindow[];
    }
  >;
  heatmap90d: UptimeDay[];
  logs: CheckLogEntry[];
}

export interface IncidentUiItem {
  id: string;
  monitorId: string;
  monitorName: string;
  severity: 'CRITICAL' | 'DEGRADED';
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';
  startedAtUtc: string;
  endedAtUtc: string | null;
  duration: string;
  httpCode: number | null;
  cause: string;
  region: string;
}

export interface RootCauseSummary {
  label: string;
  code: string;
  count: number;
  sharePct: number;
  color: string;
}

export interface StatusDistributionBucket {
  codeGroup: string;
  label: string;
  count: number;
  pct: number;
  tone: 'emerald' | 'cyan' | 'amber' | 'rose';
}

export interface RegionalWorkerTelemetry {
  region: string;
  status: 'HEALTHY' | 'DEGRADED';
  sampleCount: number;
  activeMonitors: number;
  avgDnsMs: number | null;
  avgTlsMs: number | null;
  avgTtfbMs: number | null;
  errorRatePct: number;
}

export interface SlaReliabilitySummary {
  uptimePct: number | null;
  totalProbes: number;
  successfulProbes: number;
  failedProbes: number;
  degradedProbes: number;
  avgLatencyMs: number | null;
  p50Ms: number | null;
  p95Ms: number | null;
}

export interface PhaseLatencyAggregate {
  sampleCount: number;
  avgDnsMs: number | null;
  avgTcpMs: number | null;
  avgTlsMs: number | null;
  avgTtfbMs: number | null;
  avgTotalMs: number | null;
  dominantPhase: string | null;
}

export interface EndpointRiskRow {
  id: string;
  name: string;
  url: string;
  status: MonitorStatus;
  probeCount: number;
  failedCount: number;
  errorRatePct: number;
  uptimePct: number | null;
  p50Ms: number | null;
  p95Ms: number | null;
  slowThresholdMs: number;
}

export const TIME_WINDOW_MS: Record<TimeRange, number> = {
  '1h': 3600_000,
  '24h': 86400_000,
  '7d': 7 * 86400_000,
  '30d': 30 * 86400_000,
};

export type AlertDeliveryLogItem = AlertDeliveryRecord;

export function createEmptySeries(): MonitorTelemetry['series'] {
  return {
    '1h': { points: [], incidentWindows: [] },
    '24h': { points: [], incidentWindows: [] },
    '7d': { points: [], incidentWindows: [] },
    '30d': { points: [], incidentWindows: [] },
  };
}

export function formatRelativeTimestamp(isoTimestamp?: string): string {
  if (!isoTimestamp) return 'awaiting first check';
  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) return isoTimestamp;
  const diffSec = Math.max(0, Math.round((Date.now() - parsed) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec} seconds ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? '' : 's'} ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr === 1 ? '' : 's'} ago`;
  const diffDay = Math.round(diffHr / 24);
  return `${diffDay} day${diffDay === 1 ? '' : 's'} ago`;
}

export function formatUtcStamp(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

function formatDurationSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (mins < 60) return `${mins}m ${String(rem).padStart(2, '0')}s`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ${mins % 60}m`;
}

function deriveIncidentWindows(points: LatencyPoint[]): IncidentWindow[] {
  const windows: IncidentWindow[] = [];
  let start = -1;
  for (let i = 0; i < points.length; i += 1) {
    if (points[i].incident && start === -1) {
      start = i;
    } else if (!points[i].incident && start !== -1) {
      windows.push({
        startIdx: start,
        endIdx: i - 1,
        label: points[start].note || 'Outage window',
        code: 'OUTAGE',
      });
      start = -1;
    }
  }
  if (start !== -1) {
    windows.push({
      startIdx: start,
      endIdx: points.length - 1,
      label: points[start].note || 'Outage window',
      code: 'OUTAGE',
    });
  }
  return windows;
}

export function mapApiMonitorToTelemetry(
  record: MonitorRecord,
  checks: CheckLogRecord[] = []
): MonitorTelemetry {
  const slowThresholdMs = record.slowThresholdMs ?? 400;
  const failureThreshold = record.failureThreshold ?? 2;
  const sortedDesc = [...checks].sort(
    (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
  );
  const sortedAsc = [...sortedDesc].reverse();

  const deriveDisplayStatus = (
    rawStatus: 'UP' | 'DOWN' | 'PENDING',
    latencyMs?: number
  ): MonitorStatus => {
    if (rawStatus === 'DOWN') return 'DOWN';
    if (rawStatus === 'PENDING') return 'PENDING';
    if (typeof latencyMs === 'number' && latencyMs >= slowThresholdMs) return 'DEGRADED';
    return 'UP';
  };

  const status = deriveDisplayStatus(record.currentStatus, record.lastLatencyMs);

  const logs: CheckLogEntry[] = sortedDesc.map((c) => {
    const checkDisplayStatus = deriveDisplayStatus(c.status, c.latencyMs);
    return {
      id: c.checkId,
      timestamp: formatUtcStamp(c.timestamp),
      status: checkDisplayStatus,
      httpCode: c.statusCode ?? null,
      latencyMs: c.latencyMs,
      error:
        c.errorReason ||
        (checkDisplayStatus === 'DEGRADED'
          ? `Slow response (>${slowThresholdMs}ms)`
          : '—'),
    };
  });

  const nowMs = Date.now();
  const windowDurations: Record<TimeRange, number> = {
    '1h': 3600_000,
    '24h': 86400_000,
    '7d': 7 * 86400_000,
    '30d': 30 * 86400_000,
  };

  const series = createEmptySeries();
  const rawSummary: Record<TimeRange, HttpStatusWindowSummary> = {
    '1h': { s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0 },
    '24h': { s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0 },
    '7d': { s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0 },
    '30d': { s2xx: 0, s3xx: 0, s4xx: 0, s5xx: 0 },
  };

  (['1h', '24h', '7d', '30d'] as TimeRange[]).forEach((range) => {
    const cutoff = nowMs - windowDurations[range];
    const inWindow = sortedAsc.filter((c) => Date.parse(c.timestamp) >= cutoff);

    const pts: LatencyPoint[] = inWindow.map((c, idx) => {
      const code = c.statusCode;
      if (typeof code === 'number') {
        if (code >= 200 && code < 300) rawSummary[range].s2xx += 1;
        else if (code >= 300 && code < 400) rawSummary[range].s3xx += 1;
        else if (code >= 400 && code < 500) rawSummary[range].s4xx += 1;
        else if (code >= 500) rawSummary[range].s5xx += 1;
      } else if (c.status === 'DOWN') {
        rawSummary[range].s5xx += 1;
      }

      const d = new Date(c.timestamp);
      const label =
        range === '1h' || range === '24h'
          ? d.toISOString().slice(11, 16)
          : `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;

      return {
        index: idx,
        label,
        timestamp: formatUtcStamp(c.timestamp),
        isoTimestamp: c.timestamp,
        checkId: c.checkId,
        p50: c.latencyMs,
        p95: c.latencyMs,
        incident: c.status === 'DOWN',
        note: c.errorReason,
      };
    });

    series[range] = {
      points: pts,
      incidentWindows: deriveIncidentWindows(pts),
    };
  });

  const dayMap = new Map<string, { total: number; up: number; incidents: number }>();
  for (const c of sortedAsc) {
    const date = c.timestamp.slice(0, 10);
    const entry = dayMap.get(date) ?? { total: 0, up: 0, incidents: 0 };
    entry.total += 1;
    if (c.status !== 'DOWN') entry.up += 1;
    else entry.incidents += 1;
    dayMap.set(date, entry);
  }

  const heatmap90d: UptimeDay[] = Array.from(dayMap.entries()).map(([date, stats]) => {
    const pct = Number(((stats.up / stats.total) * 100).toFixed(2));
    return {
      date,
      uptimePct: pct,
      incidents: stats.incidents,
      state: pct < 97.5 ? 'red' : pct < 99.8 ? 'yellow' : 'green',
    };
  });

  const latestCheck = sortedDesc[0];
  const latestDownCheck = sortedDesc.find((c) => c.status === 'DOWN');
  const activeIncident: ActiveIncidentInfo | undefined =
    status === 'DOWN'
      ? {
          durationMinutes: Math.max(1, record.intervalMinutes),
          startedAtUtc: (latestDownCheck?.timestamp ?? record.updatedAt).slice(11, 16) + ' UTC',
          httpCode: latestDownCheck?.statusCode ?? record.lastStatusCode ?? null,
          error: latestDownCheck?.errorReason || 'Target endpoint failing consecutive probes',
        }
      : undefined;

  // Strictly use real measured timing and TLS telemetry from backend records (never synthesize estimates)
  const timing: TimingBreakdownData | null = latestCheck?.timing ?? record.lastTiming ?? null;
  const tlsHealth: TlsHealthData | null = latestCheck?.tls ?? record.lastTls ?? null;

  return {
    id: record.monitorId,
    name: record.name,
    url: record.url,
    method: record.method,
    intervalMinutes: record.intervalMinutes,
    timeoutMs: record.timeoutMs,
    alertEnabled: record.alertEnabled ?? true,
    alertEmails: record.alertEmails ?? [],
    failureThreshold,
    slowThresholdMs,
    consecutiveFailures: record.consecutiveFailures ?? 0,
    status,
    currentLatencyMs: record.lastLatencyMs ?? latestCheck?.latencyMs ?? null,
    lastCheckedText: formatRelativeTimestamp(record.lastCheckTimestamp ?? latestCheck?.timestamp),
    incident: activeIncident,
    timing,
    tlsHealth,
    httpSummary: sortedDesc.length > 0 ? rawSummary : null,
    series,
    heatmap90d,
    logs,
  };
}

export function formatIncidentForUi(inc: IncidentRecord): IncidentUiItem {
  const isResolved = inc.status === 'RESOLVED';
  const durationSec =
    typeof inc.durationSeconds === 'number'
      ? inc.durationSeconds
      : Math.max(1, Math.round((Date.now() - Date.parse(inc.startedAt)) / 1000));

  return {
    id: inc.incidentId,
    monitorId: inc.monitorId,
    monitorName: inc.monitorName || inc.monitorId,
    severity: inc.severity ?? 'CRITICAL',
    status: inc.status ?? 'ACTIVE',
    startedAtUtc: formatUtcStamp(inc.startedAt),
    endedAtUtc: inc.resolvedAt ? formatUtcStamp(inc.resolvedAt) : null,
    duration: isResolved
      ? formatDurationSeconds(durationSec)
      : `${formatDurationSeconds(durationSec)} (ongoing)`,
    httpCode: inc.httpCode ?? null,
    cause: inc.rootCause || 'Target endpoint failed consecutive probes',
    region: inc.region || 'ap-southeast-1',
  };
}

export function computeRootCauseBreakdown(incidents: IncidentRecord[]): RootCauseSummary[] {
  if (incidents.length === 0) return [];

  const counts = new Map<string, { label: string; code: string; count: number; color: string }>();
  for (const inc of incidents) {
    const raw = inc.rootCause || 'Probe Failure';
    const key = raw.toLowerCase();
    let code = 'Endpoint Fault';
    let color = 'bg-amber-400';

    if (typeof inc.httpCode === 'number' && inc.httpCode >= 500) {
      code = `${Math.floor(inc.httpCode / 100)}xx Upstream`;
      color = 'bg-rose-500';
    } else if (typeof inc.httpCode === 'number' && inc.httpCode >= 400) {
      code = '4xx Response';
      color = 'bg-orange-500';
    } else if (key.includes('timeout') || key.includes('etimedout')) {
      code = 'Timeout';
      color = 'bg-orange-500';
    } else if (key.includes('cert') || key.includes('ssl') || key.includes('tls')) {
      code = 'TLS / Cert';
      color = 'bg-purple-400';
    } else if (key.includes('refused') || key.includes('econn')) {
      code = 'TCP Connect';
      color = 'bg-amber-400';
    }

    const existing = counts.get(raw) ?? { label: raw, code, count: 0, color };
    existing.count += 1;
    counts.set(raw, existing);
  }

  const total = Math.max(1, incidents.length);
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((entry) => ({
      ...entry,
      sharePct: Math.round((entry.count / total) * 100),
    }));
}

export function computeAnalyticsFromRealData(
  monitors: MonitorTelemetry[],
  checksByMonitorId: Record<string, CheckLogRecord[]>,
  timeRange: TimeRange
): {
  comparisonRows: {
    id: string;
    name: string;
    status: MonitorStatus;
    p50: number | null;
    p95: number | null;
    peak: number | null;
  }[];
  maxScale: number;
  statusDistribution: StatusDistributionBucket[];
  workerTelemetry: RegionalWorkerTelemetry | null;
  slaOverview: SlaReliabilitySummary;
  phaseBreakdown: PhaseLatencyAggregate;
  endpointRiskRows: EndpointRiskRow[];
} {
  const cutoffMs = Date.now() - TIME_WINDOW_MS[timeRange];

  let c2xx = 0;
  let c3xx = 0;
  let c4xx = 0;
  let c5xx = 0;
  let cNetErr = 0;

  let dnsSum = 0;
  let tcpSum = 0;
  let tlsSum = 0;
  let ttfbSum = 0;
  let timingCount = 0;
  let tlsTimingCount = 0;
  let totalChecksInWindow = 0;
  let failedChecksInWindow = 0;
  let degradedChecksInWindow = 0;
  const allLatencies: number[] = [];
  const endpointRiskRows: EndpointRiskRow[] = [];

  const comparisonRows = monitors.map((mon) => {
    const rawChecks = (checksByMonitorId[mon.id] ?? []).filter(
      (c) => Date.parse(c.timestamp) >= cutoffMs
    );

    if (rawChecks.length === 0) {
      endpointRiskRows.push({
        id: mon.id,
        name: mon.name,
        url: mon.url,
        status: mon.status,
        probeCount: 0,
        failedCount: 0,
        errorRatePct: 0,
        uptimePct: null,
        p50Ms: null,
        p95Ms: null,
        slowThresholdMs: mon.slowThresholdMs,
      });
      return {
        id: mon.id,
        name: mon.name,
        status: mon.status,
        p50: null,
        p95: null,
        peak: null,
      };
    }

    const latencies = rawChecks.map((c) => c.latencyMs).sort((a, b) => a - b);
    const p50 = latencies[Math.floor(latencies.length * 0.5)] ?? latencies[0];
    const p95Idx = Math.min(latencies.length - 1, Math.floor(latencies.length * 0.95));
    const p95 = latencies[p95Idx] ?? latencies[latencies.length - 1];
    const peak = latencies[latencies.length - 1];

    let monFailed = 0;
    for (const c of rawChecks) {
      totalChecksInWindow += 1;
      allLatencies.push(c.latencyMs);
      if (c.status === 'DOWN') {
        failedChecksInWindow += 1;
        monFailed += 1;
      } else if (c.latencyMs >= mon.slowThresholdMs) {
        degradedChecksInWindow += 1;
      }

      if (typeof c.statusCode === 'number') {
        if (c.statusCode >= 200 && c.statusCode < 300) c2xx += 1;
        else if (c.statusCode >= 300 && c.statusCode < 400) c3xx += 1;
        else if (c.statusCode >= 400 && c.statusCode < 500) c4xx += 1;
        else if (c.statusCode >= 500) c5xx += 1;
      } else if (c.status === 'DOWN') {
        cNetErr += 1;
      }

      if (c.timing) {
        dnsSum += c.timing.dnsMs;
        tcpSum += c.timing.tcpMs;
        ttfbSum += c.timing.ttfbMs;
        timingCount += 1;
        if (c.timing.tlsMs > 0) {
          tlsSum += c.timing.tlsMs;
          tlsTimingCount += 1;
        }
      }
    }

    const monErrorRatePct = Number(((monFailed / rawChecks.length) * 100).toFixed(2));
    endpointRiskRows.push({
      id: mon.id,
      name: mon.name,
      url: mon.url,
      status: mon.status,
      probeCount: rawChecks.length,
      failedCount: monFailed,
      errorRatePct: monErrorRatePct,
      uptimePct: Number((100 - monErrorRatePct).toFixed(2)),
      p50Ms: p50,
      p95Ms: p95,
      slowThresholdMs: mon.slowThresholdMs,
    });

    return {
      id: mon.id,
      name: mon.name,
      status: mon.status,
      p50,
      p95,
      peak,
    };
  });

  const maxScale = Math.max(400, ...comparisonRows.map((r) => r.p95 ?? 0));
  const totalCodes = c2xx + c3xx + c4xx + c5xx + cNetErr;

  const statusDistribution: StatusDistributionBucket[] =
    totalCodes === 0
      ? []
      : [
          {
            codeGroup: '2xx OK',
            label: 'Healthy 2xx Handshake',
            count: c2xx,
            pct: Number(((c2xx / totalCodes) * 100).toFixed(1)),
            tone: 'emerald',
          },
          {
            codeGroup: '3xx Redirect',
            label: 'Redirect / Cache',
            count: c3xx,
            pct: Number(((c3xx / totalCodes) * 100).toFixed(1)),
            tone: 'cyan',
          },
          {
            codeGroup: '4xx Client',
            label: 'Client / Rate Limit',
            count: c4xx,
            pct: Number(((c4xx / totalCodes) * 100).toFixed(1)),
            tone: 'amber',
          },
          {
            codeGroup: '5xx Server',
            label: 'Upstream 5xx Fault',
            count: c5xx,
            pct: Number(((c5xx / totalCodes) * 100).toFixed(1)),
            tone: 'rose',
          },
          {
            codeGroup: 'NET ERR',
            label: 'Timeout / Socket / TLS',
            count: cNetErr,
            pct: Number(((cNetErr / totalCodes) * 100).toFixed(1)),
            tone: 'rose',
          },
        ];

  const errorRatePct =
    totalChecksInWindow > 0
      ? Number(((failedChecksInWindow / totalChecksInWindow) * 100).toFixed(2))
      : 0;

  const sortedAllLatencies = [...allLatencies].sort((a, b) => a - b);
  const avgLatencyMs =
    allLatencies.length > 0
      ? Math.round(allLatencies.reduce((sum, v) => sum + v, 0) / allLatencies.length)
      : null;
  const overallP50 =
    sortedAllLatencies.length > 0
      ? sortedAllLatencies[Math.floor(sortedAllLatencies.length * 0.5)]
      : null;
  const overallP95 =
    sortedAllLatencies.length > 0
      ? sortedAllLatencies[
          Math.min(sortedAllLatencies.length - 1, Math.floor(sortedAllLatencies.length * 0.95))
        ]
      : null;

  const avgDnsMs = timingCount > 0 ? Math.round(dnsSum / timingCount) : null;
  const avgTcpMs = timingCount > 0 ? Math.round(tcpSum / timingCount) : null;
  const avgTlsMs = tlsTimingCount > 0 ? Math.round(tlsSum / tlsTimingCount) : null;
  const avgTtfbMs = timingCount > 0 ? Math.round(ttfbSum / timingCount) : null;
  const avgTotalMs =
    avgDnsMs !== null && avgTcpMs !== null && avgTtfbMs !== null
      ? avgDnsMs + avgTcpMs + (avgTlsMs ?? 0) + avgTtfbMs
      : null;

  const phasePairs = [
    { label: 'DNS Lookup', val: avgDnsMs },
    { label: 'TCP Connect', val: avgTcpMs },
    { label: 'TLS Handshake', val: avgTlsMs },
    { label: 'TTFB', val: avgTtfbMs },
  ].filter((p): p is { label: string; val: number } => p.val !== null);
  const dominantPhase =
    phasePairs.length > 0
      ? phasePairs.reduce((best, cur) => (cur.val > best.val ? cur : best)).label
      : null;

  endpointRiskRows.sort((a, b) => {
    if (b.errorRatePct !== a.errorRatePct) return b.errorRatePct - a.errorRatePct;
    return (b.p95Ms ?? -1) - (a.p95Ms ?? -1);
  });

  const workerTelemetry: RegionalWorkerTelemetry | null =
    totalChecksInWindow > 0
      ? {
          region: 'ap-southeast-1',
          status: errorRatePct >= 25 ? 'DEGRADED' : 'HEALTHY',
          sampleCount: totalChecksInWindow,
          activeMonitors: monitors.length,
          avgDnsMs,
          avgTlsMs,
          avgTtfbMs,
          errorRatePct,
        }
      : null;

  return {
    comparisonRows,
    maxScale,
    statusDistribution,
    workerTelemetry,
    slaOverview: {
      uptimePct:
        totalChecksInWindow > 0 ? Number((100 - errorRatePct).toFixed(2)) : null,
      totalProbes: totalChecksInWindow,
      successfulProbes: totalChecksInWindow - failedChecksInWindow,
      failedProbes: failedChecksInWindow,
      degradedProbes: degradedChecksInWindow,
      avgLatencyMs,
      p50Ms: overallP50,
      p95Ms: overallP95,
    },
    phaseBreakdown: {
      sampleCount: timingCount,
      avgDnsMs,
      avgTcpMs,
      avgTlsMs,
      avgTtfbMs,
      avgTotalMs,
      dominantPhase,
    },
    endpointRiskRows,
  };
}
