import type {
  AlertDeliveryRecord,
  CheckLogRecord,
  IncidentRecord,
} from '@vera/shared';

const FORMULA_PREFIX_PATTERN = /^[\s]*[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV quoting so
 * Excel/Google Sheets never interpret cells starting with =, +, -, @, tab, or CR.
 */
export function sanitizeCsvCellText(text: string): string {
  return FORMULA_PREFIX_PATTERN.test(text) ? `'${text}` : text;
}

/**
 * RFC-4180 CSV cell escaping with formula-injection neutralization.
 * Quotes fields containing commas, quotes, or newlines.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const sanitized = sanitizeCsvCellText(String(value));
  if (/[",\r\n]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

/**
 * Serializes headers + rows as UTF-8 CSV and triggers a browser file download.
 */
export function serializeCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return lines.join('\r\n');
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  if (typeof window === 'undefined') return;
  const csv = serializeCsv(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface CheckExportRow {
  monitorName: string;
  monitorUrl: string;
  check: CheckLogRecord;
}

export function exportChecksCsv(filename: string, items: CheckExportRow[]): void {
  const headers = [
    'Timestamp (UTC)',
    'Monitor',
    'URL',
    'Status',
    'HTTP Code',
    'Latency (ms)',
    'DNS (ms)',
    'TCP (ms)',
    'TLS (ms)',
    'TTFB (ms)',
    'Error Reason',
  ];
  const rows = items.map(({ monitorName, monitorUrl, check }) => [
    check.timestamp,
    monitorName,
    monitorUrl,
    check.status,
    check.statusCode ?? '',
    check.latencyMs,
    check.timing?.dnsMs ?? '',
    check.timing?.tcpMs ?? '',
    check.timing?.tlsMs ?? '',
    check.timing?.ttfbMs ?? '',
    check.errorReason ?? '',
  ]);
  downloadCsv(filename, headers, rows);
}

export function exportIncidentsCsv(filename: string, incidents: IncidentRecord[]): void {
  const headers = [
    'Incident ID',
    'Started At (UTC)',
    'Resolved At (UTC)',
    'Monitor',
    'Severity',
    'Status',
    'Duration (s)',
    'HTTP Code',
    'Region',
    'Root Cause',
  ];
  const rows = incidents.map((inc) => [
    inc.incidentId,
    inc.startedAt,
    inc.resolvedAt ?? '',
    inc.monitorName || inc.monitorId,
    inc.severity,
    inc.status,
    inc.durationSeconds ?? '',
    inc.httpCode ?? '',
    inc.region,
    inc.rootCause ?? '',
  ]);
  downloadCsv(filename, headers, rows);
}

export function exportAlertsCsv(filename: string, alerts: AlertDeliveryRecord[]): void {
  const headers = [
    'Timestamp (UTC)',
    'Alert ID',
    'Monitor',
    'Channel',
    'Recipients',
    'Trigger',
    'State',
    'Delivery (ms)',
    'Error Reason',
  ];
  const rows = alerts.map((a) => [
    a.timestamp,
    a.alertId,
    a.monitorName,
    a.channel,
    a.recipientEmails.join('; '),
    a.trigger,
    a.state,
    a.deliveryMs,
    a.errorReason ?? '',
  ]);
  downloadCsv(filename, headers, rows);
}
