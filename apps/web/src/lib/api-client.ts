import type {
  AlertDeliveryRecord,
  CheckLogRecord,
  CreateMonitorInput,
  IncidentRecord,
  IncidentStatus,
  MonitorRecord,
  PlanLimits,
  TenantProfile,
  UpdateMonitorInput,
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

export interface GetChecksResponse {
  monitorId: string;
  checks: CheckLogRecord[];
  count: number;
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
}

export interface ListAlertsResponse {
  alerts: AlertDeliveryRecord[];
  count: number;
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

export function fetchMonitorChecks(monitorId: string, limit = 50): Promise<GetChecksResponse> {
  return apiRequest<GetChecksResponse>(
    `/v1/monitors/${encodeURIComponent(monitorId)}/checks?limit=${limit}`,
    { method: 'GET' }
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

export function fetchIncidents(): Promise<ListIncidentsResponse> {
  return apiRequest<ListIncidentsResponse>('/incidents', { method: 'GET' });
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

export function fetchAlerts(): Promise<ListAlertsResponse> {
  return apiRequest<ListAlertsResponse>('/alerts', { method: 'GET' });
}
