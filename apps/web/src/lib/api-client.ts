import {
  MAX_TELEMETRY_PAGE_SIZE,
  type AlertDeliveryRecord,
  type CheckLogRecord,
  type CreateMonitorInput,
  type IncidentRecord,
  type IncidentStatus,
  type MonitorRecord,
  type PlanLimits,
  type TenantProfile,
  type UpdateMonitorInput,
} from '@vera/shared';
import { getAuthToken } from './auth';

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

export const SERVICE_UNREACHABLE_MESSAGE =
  'Unable to reach the monitoring service right now. Please try again shortly.';

export { getAuthToken, getUserEmailFromSession } from './auth';

export class ApiClientError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
  }
}

export interface EmailVerificationState {
  sandboxMode: boolean;
  verified: boolean;
  status: string;
}

export interface VerifyEmailResponse extends EmailVerificationState {
  email: string;
  verificationSent: boolean;
  message?: string;
}

export interface AccountResponse {
  profile: TenantProfile;
  limits: PlanLimits;
  usage: {
    monitorsCount: number;
    manualProbesUsedToday: number;
    manualProbesRemaining: number;
  };
  emailVerification?: EmailVerificationState;
}

export interface ListMonitorsResponse {
  monitors: MonitorRecord[];
  count: number;
}

export interface TelemetryWindowQuery {
  from?: string;
  to?: string;
  limit?: number;
  cursor?: string;
}

export interface GetChecksResponse {
  monitorId: string;
  checks: CheckLogRecord[];
  count: number;
  nextCursor?: string;
}

export interface ProbeNowResponse {
  monitorId: string;
  check: CheckLogRecord;
  currentStatus: 'UP' | 'DOWN' | 'PENDING';
  previousStatus: 'UP' | 'DOWN' | 'PENDING';
  consecutiveFailures: number;
  alertQueued: boolean;
  manualProbesUsedToday: number;
  manualProbesRemaining: number;
  manualProbeLimit: number;
}

export interface ListIncidentsResponse {
  incidents: IncidentRecord[];
  count: number;
  nextCursor?: string;
}

export interface ListAlertsResponse {
  alerts: AlertDeliveryRecord[];
  count: number;
  nextCursor?: string;
}

export function hasApiBaseUrl(): boolean {
  return API_BASE_URL.length > 0;
}

export function isAuthenticatedSession(): boolean {
  return Boolean(getAuthToken());
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!API_BASE_URL) {
    console.error('NEXT_PUBLIC_API_URL is not configured');
    throw new ApiClientError(0, SERVICE_UNREACHABLE_MESSAGE);
  }

  const token = getAuthToken();
  if (!token) {
    throw new ApiClientError(401, 'Authentication required');
  }

  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const data = (await response.json()) as { error?: string; message?: string };
      errorMessage = data.error || data.message || errorMessage;
    } catch {
      // Non-JSON error response
    }
    throw new ApiClientError(response.status, errorMessage);
  }

  return (await response.json()) as T;
}

export function fetchAccount(): Promise<AccountResponse> {
  return apiRequest<AccountResponse>('/v1/account', { method: 'GET' });
}

export function verifyAccountEmailApi(email?: string): Promise<VerifyEmailResponse> {
  return apiRequest<VerifyEmailResponse>('/v1/account/verify-email', {
    method: 'POST',
    body: JSON.stringify(email ? { email } : {}),
  });
}

export function fetchMonitors(): Promise<ListMonitorsResponse> {
  return apiRequest<ListMonitorsResponse>('/v1/monitors', { method: 'GET' });
}

function buildTelemetryQueryString(params?: TelemetryWindowQuery): string {
  if (!params) return '';
  const search = new URLSearchParams();
  if (typeof params.limit === 'number') search.set('limit', String(params.limit));
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  if (params.cursor) search.set('cursor', params.cursor);
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

async function fetchAllCursorPages<R extends { nextCursor?: string }, Item>(
  fetchPage: (cursor?: string) => Promise<R>,
  pickItems: (res: R) => Item[],
  maxPages = 50
): Promise<Item[]> {
  const all: Item[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < maxPages; page += 1) {
    const res = await fetchPage(cursor);
    all.push(...pickItems(res));
    if (!res.nextCursor) break;
    cursor = res.nextCursor;
  }
  return all;
}

export function fetchMonitorChecks(
  monitorId: string,
  options: number | TelemetryWindowQuery = 200
): Promise<GetChecksResponse> {
  const query: TelemetryWindowQuery =
    typeof options === 'number' ? { limit: options } : options;
  return apiRequest<GetChecksResponse>(
    `/v1/monitors/${encodeURIComponent(monitorId)}/checks${buildTelemetryQueryString(query)}`,
    { method: 'GET' }
  );
}

export function fetchAllMonitorChecks(
  monitorId: string,
  query: Omit<TelemetryWindowQuery, 'cursor'> = {}
): Promise<CheckLogRecord[]> {
  const limit = query.limit ?? MAX_TELEMETRY_PAGE_SIZE;
  return fetchAllCursorPages(
    (cursor) => fetchMonitorChecks(monitorId, { ...query, limit, cursor }),
    (res) => res.checks
  );
}

export function createMonitorApi(input: CreateMonitorInput): Promise<MonitorRecord> {
  return apiRequest<MonitorRecord>('/v1/monitors', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateMonitorApi(
  monitorId: string,
  input: UpdateMonitorInput
): Promise<MonitorRecord> {
  return apiRequest<MonitorRecord>(`/v1/monitors/${encodeURIComponent(monitorId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function deleteMonitorApi(
  monitorId: string
): Promise<{ success: boolean; deletedMonitorId: string }> {
  return apiRequest<{ success: boolean; deletedMonitorId: string }>(
    `/v1/monitors/${encodeURIComponent(monitorId)}`,
    { method: 'DELETE' }
  );
}

export function probeMonitorNowApi(monitorId: string): Promise<ProbeNowResponse> {
  return apiRequest<ProbeNowResponse>(
    `/v1/monitors/${encodeURIComponent(monitorId)}/probe`,
    { method: 'POST' }
  );
}

export function fetchIncidents(query?: TelemetryWindowQuery): Promise<ListIncidentsResponse> {
  return apiRequest<ListIncidentsResponse>(
    `/incidents${buildTelemetryQueryString(query)}`,
    { method: 'GET' }
  );
}

export function fetchAllIncidents(
  query: Omit<TelemetryWindowQuery, 'cursor'> = {}
): Promise<IncidentRecord[]> {
  const limit = query.limit ?? MAX_TELEMETRY_PAGE_SIZE;
  return fetchAllCursorPages(
    (cursor) => fetchIncidents({ ...query, limit, cursor }),
    (res) => res.incidents
  );
}

export function updateIncidentStatusApi(
  incidentId: string,
  status: Extract<IncidentStatus, 'ACKNOWLEDGED' | 'RESOLVED'>
): Promise<IncidentRecord> {
  return apiRequest<IncidentRecord>(
    `/incidents/${encodeURIComponent(incidentId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  );
}

export function fetchAlerts(query?: TelemetryWindowQuery): Promise<ListAlertsResponse> {
  return apiRequest<ListAlertsResponse>(
    `/alerts${buildTelemetryQueryString(query)}`,
    { method: 'GET' }
  );
}

export function fetchAllAlerts(
  query: Omit<TelemetryWindowQuery, 'cursor'> = {}
): Promise<AlertDeliveryRecord[]> {
  const limit = query.limit ?? MAX_TELEMETRY_PAGE_SIZE;
  return fetchAllCursorPages(
    (cursor) => fetchAlerts({ ...query, limit, cursor }),
    (res) => res.alerts
  );
}
