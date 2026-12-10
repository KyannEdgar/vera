'use client';

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  CHECK_RETENTION_DAYS,
  PLAN_LIMITS,
  type AlertDeliveryRecord,
  type CheckLogRecord,
  type FailureThreshold,
  type IncidentRecord,
  type PlanLimits,
  type PlanTier,
} from '@vera/shared';
import {
  ApiClientError,
  SERVICE_UNREACHABLE_MESSAGE,
  createMonitorApi,
  deleteMonitorApi,
  fetchAccount,
  fetchAllAlerts,
  fetchAllIncidents,
  fetchAllMonitorChecks,
  fetchMonitors,
  hasApiBaseUrl,
  probeMonitorNowApi,
  updateIncidentStatusApi,
  updateMonitorApi,
  verifyAccountEmailApi,
  type EmailVerificationState,
  type VerifyEmailResponse,
} from '@/lib/api-client';
import {
  clearAuthTokens,
  fetchAuthSession,
  performCognitoLogout,
} from '@/lib/auth';
import {
  computeRootCauseBreakdown,
  formatIncidentForUi,
  mapApiMonitorToTelemetry,
  type DashboardSection,
  type IncidentUiItem,
  type InspectedCheckSample,
  type MonitorTelemetry,
  type RootCauseSummary,
  type TimeRange,
} from './telemetry-data';

export type SurfaceMode = 'solid' | 'glass';
export type AuthSessionStatus = 'checking' | 'authenticated' | 'unauthenticated';

export const PROTECTED_SETTINGS_TOOL_IDS = new Set([
  'account-plan-quotas',
  'appearance-surface-mode',
  'tool-visibility-layout',
]);

export const DEFAULT_TOOL_ORDERS: Record<DashboardSection, string[]> = {
  monitors: [
    'latency-chart',
    'uptime-heatmap',
    'timing-breakdown',
    'tls-health',
    'http-status-dist',
    'check-log',
    'telemetry-export',
  ],
  incidents: ['incident-timeline', 'root-cause-breakdown', 'alert-delivery-logs'],
  analytics: [
    'sla-reliability-overview',
    'multi-monitor-latency',
    'status-code-distribution',
    'phase-latency-bottleneck',
    'slowest-error-endpoints',
    'regional-edge-health',
    'telemetry-export',
  ],
  settings: ['account-plan-quotas', 'appearance-surface-mode', 'tool-visibility-layout'],
};

export const TELEMETRY_TOOL_CATALOG: Record<
  Exclude<DashboardSection, 'settings'>,
  { id: string; title: string }[]
> = {
  monitors: [
    { id: 'latency-chart', title: 'Latency (p50 / p95)' },
    { id: 'uptime-heatmap', title: '30-Day Uptime' },
    { id: 'timing-breakdown', title: 'Timing Breakdown' },
    { id: 'tls-health', title: 'TLS & Certificate Health' },
    { id: 'http-status-dist', title: 'HTTP Status Distribution' },
    { id: 'check-log', title: 'Recent Check Log' },
    { id: 'telemetry-export', title: 'Export Telemetry (CSV)' },
  ],
  incidents: [
    { id: 'incident-timeline', title: 'Active & Past Incident Timeline' },
    { id: 'root-cause-breakdown', title: 'Root Cause Breakdown' },
    { id: 'alert-delivery-logs', title: 'Alert Delivery Logs (SQS / SES)' },
  ],
  analytics: [
    { id: 'sla-reliability-overview', title: 'Uptime & Reliability' },
    { id: 'multi-monitor-latency', title: 'Multi-Monitor Latency Comparison' },
    { id: 'status-code-distribution', title: 'Status Code Distribution' },
    { id: 'phase-latency-bottleneck', title: 'Phase Latency Bottleneck Breakdown' },
    { id: 'slowest-error-endpoints', title: 'Endpoint Speed & Health' },
    { id: 'regional-edge-health', title: 'Regional Telemetry' },
    { id: 'telemetry-export', title: 'Export Telemetry (CSV)' },
  ],
};

interface PersistedPrefs {
  surfaceMode: SurfaceMode;
  backgroundEnabled: boolean;
  selectedMonitorId: string;
  timeRange: TimeRange;
  hiddenTools: Record<string, boolean>;
  minimizedTools: Record<string, boolean>;
  toolOrders: Record<DashboardSection, string[]>;
}

const PREFS_STORAGE_KEY = 'vera.dashboard.prefs.v5';

const DEFAULT_PREFS: PersistedPrefs = {
  surfaceMode: 'solid',
  backgroundEnabled: true,
  selectedMonitorId: '',
  timeRange: '24h',
  hiddenTools: {},
  minimizedTools: {},
  toolOrders: DEFAULT_TOOL_ORDERS,
};

export interface ProbeConfigPayload {
  name: string;
  url: string;
  method: 'GET' | 'HEAD';
  intervalMinutes: 1 | 5 | 15 | 30 | 60;
  timeoutMs: number;
  alertEnabled: boolean;
  alertEmails: string[];
  failureThreshold: FailureThreshold;
  slowThresholdMs: number;
}

export interface DashboardAccountState {
  email: string;
  plan: PlanTier;
  limits: PlanLimits;
  monitorsCount: number;
  manualProbesUsedToday: number;
  manualProbesRemaining: number;
  emailVerification: EmailVerificationState;
  source: 'live' | 'unconfigured';
}

export type MutationActionResult = { ok: true } | { ok: false; error: string };
export type VerifyEmailActionResult =
  | { ok: true; data: VerifyEmailResponse }
  | { ok: false; error: string };

interface DashboardContextType {
  authStatus: AuthSessionStatus;
  apiConfigured: boolean;
  isLoadingData: boolean;
  monitors: MonitorTelemetry[];
  selectedMonitor: MonitorTelemetry | null;
  selectedMonitorId: string;
  selectMonitorById: (id: string) => void;
  allChecksByMonitorId: Record<string, CheckLogRecord[]>;
  inspectedCheck: InspectedCheckSample | null;
  setInspectedCheck: React.Dispatch<React.SetStateAction<InspectedCheckSample | null>>;
  addMonitor: (input: ProbeConfigPayload) => Promise<MutationActionResult>;
  updateMonitor: (id: string, input: ProbeConfigPayload) => Promise<MutationActionResult>;
  deleteMonitor: (id: string) => Promise<MutationActionResult>;
  probeMonitorNow: (monitorId?: string) => Promise<void>;
  isProbing: boolean;
  actionError: string | null;
  clearActionError: () => void;
  account: DashboardAccountState;
  requestEmailVerification: (email?: string) => Promise<VerifyEmailActionResult>;
  refreshAccountVerification: () => Promise<void>;
  incidents: IncidentUiItem[];
  rawIncidents: IncidentRecord[];
  rootCauseBreakdown: RootCauseSummary[];
  alerts: AlertDeliveryRecord[];
  activeIncidentCount: number;
  updateIncidentStatus: (id: string, status: 'ACKNOWLEDGED' | 'RESOLVED') => Promise<void>;
  surfaceMode: SurfaceMode;
  setSurfaceMode: (mode: SurfaceMode) => void;
  backgroundEnabled: boolean;
  setBackgroundEnabled: (enabled: boolean) => void;
  timeRange: TimeRange;
  setTimeRange: (range: TimeRange) => void;
  hiddenTools: Record<string, boolean>;
  toggleToolVisibility: (toolId: string) => void;
  minimizedTools: Record<string, boolean>;
  toggleToolMinimized: (toolId: string) => void;
  expandAllTools: () => void;
  maximizedToolId: string | null;
  setMaximizedToolId: (toolId: string | null) => void;
  toolOrders: Record<DashboardSection, string[]>;
  reorderTools: (section: DashboardSection, sourceId: string, targetId: string) => void;
  resetLayout: (section?: DashboardSection) => void;
  isCreateOpen: boolean;
  openCreateModal: () => void;
  closeCreateModal: () => void;
  editingMonitor: MonitorTelemetry | null;
  openEditModal: (monitorId: string) => void;
  closeEditModal: () => void;
  signOutSession: () => void;
  prefsHydrated: boolean;
}

const DashboardContext = createContext<DashboardContextType | null>(null);

function mergeOrder(saved: string[] | undefined, defaults: string[]): string[] {
  if (!Array.isArray(saved)) return defaults;
  const valid = saved.filter((id) => defaults.includes(id));
  const missing = defaults.filter((id) => !valid.includes(id));
  return [...valid, ...missing];
}

function DashboardInnerProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [authStatus, setAuthStatus] = useState<AuthSessionStatus>('checking');
  const [sessionEmail, setSessionEmail] = useState<string>('');
  const [prefs, setPrefs] = useState<PersistedPrefs>(DEFAULT_PREFS);
  const [prefsHydrated, setPrefsHydrated] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingMonitorId, setEditingMonitorId] = useState<string | null>(null);
  const [maximizedToolId, setMaximizedToolId] = useState<string | null>(null);
  const [inspectedCheck, setInspectedCheck] = useState<InspectedCheckSample | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const apiConfigured = hasApiBaseUrl();

  useEffect(() => {
    if (!apiConfigured) {
      console.error('NEXT_PUBLIC_API_URL is not configured');
    }
  }, [apiConfigured]);

  useEffect(() => {
    let cancelled = false;

    const verifySession = async () => {
      const session = await fetchAuthSession();
      if (cancelled) return;

      if (!session.authenticated) {
        await clearAuthTokens();
        if (cancelled) return;
        setAuthStatus('unauthenticated');
        router.replace('/');
        return;
      }

      setSessionEmail(session.email ?? '');
      setAuthStatus('authenticated');
    };

    void verifySession();

    const queryMonitorId =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('monitorId')
        : null;

    try {
      const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedPrefs>;
        const sanitizedHidden: Record<string, boolean> = {};
        if (parsed.hiddenTools && typeof parsed.hiddenTools === 'object') {
          for (const [k, v] of Object.entries(parsed.hiddenTools)) {
            if (!PROTECTED_SETTINGS_TOOL_IDS.has(k) && v) {
              sanitizedHidden[k] = true;
            }
          }
        }
        setPrefs({
          surfaceMode: parsed.surfaceMode === 'glass' ? 'glass' : 'solid',
          backgroundEnabled:
            typeof parsed.backgroundEnabled === 'boolean' ? parsed.backgroundEnabled : true,
          selectedMonitorId:
            queryMonitorId ||
            (typeof parsed.selectedMonitorId === 'string' ? parsed.selectedMonitorId : ''),
          timeRange:
            parsed.timeRange === '1h' ||
            parsed.timeRange === '24h' ||
            parsed.timeRange === '7d' ||
            parsed.timeRange === '30d'
              ? parsed.timeRange
              : '24h',
          hiddenTools: sanitizedHidden,
          minimizedTools:
            parsed.minimizedTools && typeof parsed.minimizedTools === 'object'
              ? parsed.minimizedTools
              : {},
          toolOrders: {
            monitors: mergeOrder(parsed.toolOrders?.monitors, DEFAULT_TOOL_ORDERS.monitors),
            incidents: mergeOrder(parsed.toolOrders?.incidents, DEFAULT_TOOL_ORDERS.incidents),
            analytics: mergeOrder(parsed.toolOrders?.analytics, DEFAULT_TOOL_ORDERS.analytics),
            settings: mergeOrder(parsed.toolOrders?.settings, DEFAULT_TOOL_ORDERS.settings),
          },
        });
      } else if (queryMonitorId) {
        setPrefs((prev) => ({ ...prev, selectedMonitorId: queryMonitorId }));
      }
    } catch {
      // Ignore invalid JSON
    } finally {
      setPrefsHydrated(true);
    }
  }, [router]);

  useEffect(() => {
    if (!prefsHydrated) return;
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore quota errors
    }
  }, [prefs, prefsHydrated]);

  const queriesEnabled = authStatus === 'authenticated' && apiConfigured;

  // Cost-aware visibility polling (30s active tab only)
  const accountQuery = useQuery({
    queryKey: ['vera', 'account'],
    queryFn: fetchAccount,
    enabled: queriesEnabled,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const monitorsQuery = useQuery({
    queryKey: ['vera', 'monitors'],
    queryFn: fetchMonitors,
    enabled: queriesEnabled,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const retentionFromIso = useMemo(() => {
    const hourMs = Math.floor(Date.now() / 3600_000) * 3600_000;
    return new Date(hourMs - CHECK_RETENTION_DAYS * 86400_000).toISOString();
  }, []);

  const incidentsQuery = useQuery({
    queryKey: ['vera', 'incidents', retentionFromIso],
    queryFn: async () => ({
      incidents: await fetchAllIncidents({ from: retentionFromIso }),
    }),
    enabled: queriesEnabled,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const alertsQuery = useQuery({
    queryKey: ['vera', 'alerts', retentionFromIso],
    queryFn: async () => ({
      alerts: await fetchAllAlerts({ from: retentionFromIso }),
    }),
    enabled: queriesEnabled,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  // Automatically kick back to / if any backend request reports 401 Unauthorized
  useEffect(() => {
    const errors = [
      accountQuery.error,
      monitorsQuery.error,
      incidentsQuery.error,
      alertsQuery.error,
    ];
    const unauthorized = errors.some(
      (err) => err instanceof ApiClientError && err.status === 401
    );
    if (unauthorized) {
      void clearAuthTokens();
      queryClient.clear();
      setAuthStatus('unauthenticated');
      router.replace('/');
    }
  }, [
    accountQuery.error,
    monitorsQuery.error,
    incidentsQuery.error,
    alertsQuery.error,
    queryClient,
    router,
  ]);

  const monitorRecords = useMemo(
    () => monitorsQuery.data?.monitors ?? [],
    [monitorsQuery.data]
  );

  // Fetch complete 30-day check history across active monitors via cursor pagination
  const monitorChecksQueries = useQueries({
    queries: monitorRecords.map((mon) => ({
      queryKey: ['vera', 'checks', mon.monitorId, retentionFromIso],
      queryFn: async () => ({
        monitorId: mon.monitorId,
        checks: await fetchAllMonitorChecks(mon.monitorId, { from: retentionFromIso }),
      }),
      enabled: queriesEnabled,
      staleTime: 25_000,
      refetchInterval: 30_000,
      refetchIntervalInBackground: false,
    })),
  });

  // Stabilize allChecksByMonitorId by query update timestamps so unrelated UI state
  // updates (e.g. chart hover/pin) never recreate monitor references or trigger re-animations.
  const checksSignature = monitorRecords
    .map((mon, idx) => {
      const q = monitorChecksQueries[idx];
      return `${mon.monitorId}:${q?.dataUpdatedAt ?? 0}:${q?.data?.checks.length ?? 0}`;
    })
    .join('|');
  const checksSnapshotRef = useRef({ monitorRecords, monitorChecksQueries });
  checksSnapshotRef.current = { monitorRecords, monitorChecksQueries };

  const allChecksByMonitorId = useMemo(() => {
    const { monitorRecords: recs, monitorChecksQueries: qs } = checksSnapshotRef.current;
    const map: Record<string, CheckLogRecord[]> = {};
    recs.forEach((mon, idx) => {
      map[mon.monitorId] = qs[idx]?.data?.checks ?? [];
    });
    return map;
  }, [checksSignature]);

  const monitors = useMemo<MonitorTelemetry[]>(() => {
    return monitorRecords.map((rec) =>
      mapApiMonitorToTelemetry(rec, allChecksByMonitorId[rec.monitorId] ?? [])
    );
  }, [monitorRecords, allChecksByMonitorId]);

  const account = useMemo<DashboardAccountState>(() => {
    if (accountQuery.data) {
      const { profile, limits, usage, emailVerification } = accountQuery.data;
      return {
        email: profile.email || sessionEmail || 'Authenticated User',
        plan: profile.plan,
        limits,
        monitorsCount: usage.monitorsCount,
        manualProbesUsedToday: usage.manualProbesUsedToday,
        manualProbesRemaining: usage.manualProbesRemaining,
        emailVerification: emailVerification ?? {
          sandboxMode: false,
          verified: true,
          status: 'UNKNOWN',
        },
        source: 'live',
      };
    }

    const limits = PLAN_LIMITS.free;
    return {
      email: sessionEmail || 'Authenticated User',
      plan: 'free',
      limits,
      monitorsCount: monitors.length,
      manualProbesUsedToday: 0,
      manualProbesRemaining: limits.maxDailyManualProbes,
      emailVerification: {
        sandboxMode: false,
        verified: true,
        status: 'UNKNOWN',
      },
      source: apiConfigured ? 'live' : 'unconfigured',
    };
  }, [accountQuery.data, sessionEmail, monitors.length, apiConfigured]);

  const selectedMonitor = useMemo(() => {
    if (monitors.length === 0) return null;
    return monitors.find((m) => m.id === prefs.selectedMonitorId) ?? monitors[0];
  }, [monitors, prefs.selectedMonitorId]);

  const editingMonitor = useMemo(
    () => (editingMonitorId ? monitors.find((m) => m.id === editingMonitorId) ?? null : null),
    [monitors, editingMonitorId]
  );

  const rawIncidents = useMemo(
    () => incidentsQuery.data?.incidents ?? [],
    [incidentsQuery.data]
  );
  const incidents = useMemo(
    () => rawIncidents.map(formatIncidentForUi),
    [rawIncidents]
  );
  const rootCauseBreakdown = useMemo(
    () => computeRootCauseBreakdown(rawIncidents),
    [rawIncidents]
  );
  const alerts = useMemo(
    () => alertsQuery.data?.alerts ?? [],
    [alertsQuery.data]
  );

  const activeIncidentCount = useMemo(
    () => incidents.filter((inc) => inc.status === 'ACTIVE').length,
    [incidents]
  );

  const selectMonitorById = (id: string) => {
    setActionError(null);
    setInspectedCheck(null);
    setPrefs((prev) => ({ ...prev, selectedMonitorId: id }));
  };

  const createMutation = useMutation({
    mutationFn: createMonitorApi,
    onSuccess: async (created) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['vera', 'monitors'] }),
        queryClient.invalidateQueries({ queryKey: ['vera', 'account'] }),
      ]);
      setPrefs((prev) => ({ ...prev, selectedMonitorId: created.monitorId }));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ProbeConfigPayload }) =>
      updateMonitorApi(id, payload),
    onSuccess: async (_updated, vars) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['vera', 'monitors'] }),
        queryClient.invalidateQueries({ queryKey: ['vera', 'checks', vars.id] }),
      ]);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteMonitorApi,
    onSuccess: async (_res, deletedId) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['vera', 'monitors'] }),
        queryClient.invalidateQueries({ queryKey: ['vera', 'account'] }),
      ]);
      setPrefs((prev) =>
        prev.selectedMonitorId === deletedId ? { ...prev, selectedMonitorId: '' } : prev
      );
      setEditingMonitorId((curr) => (curr === deletedId ? null : curr));
    },
  });

  const probeMutation = useMutation({
    mutationFn: probeMonitorNowApi,
    onSuccess: async (_res, id) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['vera', 'monitors'] }),
        queryClient.invalidateQueries({ queryKey: ['vera', 'checks', id] }),
        queryClient.invalidateQueries({ queryKey: ['vera', 'account'] }),
        queryClient.invalidateQueries({ queryKey: ['vera', 'incidents'] }),
        queryClient.invalidateQueries({ queryKey: ['vera', 'alerts'] }),
      ]);
    },
  });

  const incidentMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACKNOWLEDGED' | 'RESOLVED' }) =>
      updateIncidentStatusApi(id, status),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['vera', 'incidents'] }),
        queryClient.invalidateQueries({ queryKey: ['vera', 'monitors'] }),
      ]);
    },
  });

  const handleUnreachableService = (): string => {
    console.error('NEXT_PUBLIC_API_URL is not configured');
    setActionError(SERVICE_UNREACHABLE_MESSAGE);
    return SERVICE_UNREACHABLE_MESSAGE;
  };

  const addMonitor = async (input: ProbeConfigPayload): Promise<MutationActionResult> => {
    setActionError(null);
    if (!apiConfigured) {
      return { ok: false, error: handleUnreachableService() };
    }
    try {
      await createMutation.mutateAsync({
        name: input.name.trim(),
        url: input.url.trim(),
        method: input.method,
        intervalMinutes: input.intervalMinutes,
        timeoutMs: input.timeoutMs,
        alertEnabled: input.alertEnabled,
        alertEmails: input.alertEmails,
        failureThreshold: input.failureThreshold,
        slowThresholdMs: input.slowThresholdMs,
      });
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create probe';
      setActionError(msg);
      return { ok: false, error: msg };
    }
  };

  const updateMonitor = async (
    id: string,
    input: ProbeConfigPayload
  ): Promise<MutationActionResult> => {
    setActionError(null);
    if (!apiConfigured) {
      return { ok: false, error: handleUnreachableService() };
    }
    try {
      await updateMutation.mutateAsync({ id, payload: input });
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update probe';
      setActionError(msg);
      return { ok: false, error: msg };
    }
  };

  const deleteMonitor = async (id: string): Promise<MutationActionResult> => {
    setActionError(null);
    if (!apiConfigured) {
      return { ok: false, error: handleUnreachableService() };
    }
    try {
      await deleteMutation.mutateAsync(id);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete probe';
      setActionError(msg);
      return { ok: false, error: msg };
    }
  };

  const probeMonitorNow = async (monitorId?: string): Promise<void> => {
    const targetId = monitorId ?? selectedMonitor?.id;
    if (!targetId) return;
    setActionError(null);

    if (!apiConfigured) {
      handleUnreachableService();
      return;
    }

    try {
      await probeMutation.mutateAsync(targetId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Live probe request failed');
    }
  };

  const updateIncidentStatus = async (
    id: string,
    status: 'ACKNOWLEDGED' | 'RESOLVED'
  ): Promise<void> => {
    setActionError(null);
    try {
      await incidentMutation.mutateAsync({ id, status });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update incident status');
    }
  };

  const requestEmailVerification = async (email?: string): Promise<VerifyEmailActionResult> => {
    if (!apiConfigured) {
      return { ok: false, error: handleUnreachableService() };
    }
    try {
      const data = await verifyAccountEmailApi(email);
      await queryClient.invalidateQueries({ queryKey: ['vera', 'account'] });
      return { ok: true, data };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send verification email';
      return { ok: false, error: msg };
    }
  };

  const refreshAccountVerification = async (): Promise<void> => {
    if (!apiConfigured) return;
    await queryClient.refetchQueries({ queryKey: ['vera', 'account'] });
  };

  const setSurfaceMode = (surfaceMode: SurfaceMode) => {
    setPrefs((prev) => ({ ...prev, surfaceMode }));
  };

  const setBackgroundEnabled = (backgroundEnabled: boolean) => {
    setPrefs((prev) => ({ ...prev, backgroundEnabled }));
  };

  const setTimeRange = (timeRange: TimeRange) => {
    setPrefs((prev) => ({ ...prev, timeRange }));
  };

  const toggleToolVisibility = (toolId: string) => {
    if (PROTECTED_SETTINGS_TOOL_IDS.has(toolId)) return;
    setPrefs((prev) => ({
      ...prev,
      hiddenTools: { ...prev.hiddenTools, [toolId]: !prev.hiddenTools[toolId] },
    }));
  };

  const toggleToolMinimized = (toolId: string) => {
    setPrefs((prev) => ({
      ...prev,
      minimizedTools: { ...prev.minimizedTools, [toolId]: !prev.minimizedTools[toolId] },
    }));
  };

  const expandAllTools = () => {
    setPrefs((prev) => ({ ...prev, minimizedTools: {} }));
  };

  const reorderTools = (section: DashboardSection, sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    setPrefs((prev) => {
      const current = [...prev.toolOrders[section]];
      const fromIndex = current.indexOf(sourceId);
      const toIndex = current.indexOf(targetId);
      if (fromIndex < 0 || toIndex < 0) return prev;
      const [moved] = current.splice(fromIndex, 1);
      current.splice(toIndex, 0, moved);
      return {
        ...prev,
        toolOrders: { ...prev.toolOrders, [section]: current },
      };
    });
  };

  const resetLayout = (section?: DashboardSection) => {
    setMaximizedToolId(null);
    setPrefs((prev) => {
      if (!section) {
        return {
          ...prev,
          hiddenTools: {},
          minimizedTools: {},
          toolOrders: DEFAULT_TOOL_ORDERS,
        };
      }
      const nextHidden = { ...prev.hiddenTools };
      const nextMin = { ...prev.minimizedTools };
      for (const id of DEFAULT_TOOL_ORDERS[section]) {
        delete nextHidden[id];
        delete nextMin[id];
      }
      return {
        ...prev,
        hiddenTools: nextHidden,
        minimizedTools: nextMin,
        toolOrders: {
          ...prev.toolOrders,
          [section]: [...DEFAULT_TOOL_ORDERS[section]],
        },
      };
    });
  };

  const signOutSession = () => {
    queryClient.clear();
    void performCognitoLogout();
  };

  return (
    <DashboardContext.Provider
      value={{
        authStatus,
        apiConfigured,
        isLoadingData: queriesEnabled && monitorsQuery.isLoading,
        monitors,
        selectedMonitor,
        selectedMonitorId: selectedMonitor?.id ?? '',
        selectMonitorById,
        allChecksByMonitorId,
        inspectedCheck,
        setInspectedCheck,
        addMonitor,
        updateMonitor,
        deleteMonitor,
        probeMonitorNow,
        isProbing: probeMutation.isPending,
        actionError,
        clearActionError: () => setActionError(null),
        account,
        requestEmailVerification,
        refreshAccountVerification,
        incidents,
        rawIncidents,
        rootCauseBreakdown,
        alerts,
        activeIncidentCount,
        updateIncidentStatus,
        surfaceMode: prefs.surfaceMode,
        setSurfaceMode,
        backgroundEnabled: prefs.backgroundEnabled,
        setBackgroundEnabled,
        timeRange: prefs.timeRange,
        setTimeRange,
        hiddenTools: prefs.hiddenTools,
        toggleToolVisibility,
        minimizedTools: prefs.minimizedTools,
        toggleToolMinimized,
        expandAllTools,
        maximizedToolId,
        setMaximizedToolId,
        toolOrders: prefs.toolOrders,
        reorderTools,
        resetLayout,
        isCreateOpen,
        openCreateModal: () => {
          setActionError(null);
          setIsCreateOpen(true);
        },
        closeCreateModal: () => setIsCreateOpen(false),
        editingMonitor,
        openEditModal: (id: string) => {
          setActionError(null);
          setEditingMonitorId(id);
        },
        closeEditModal: () => setEditingMonitorId(null),
        signOutSession,
        prefsHydrated,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 10_000,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <DashboardInnerProvider>{children}</DashboardInnerProvider>
    </QueryClientProvider>
  );
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error('useDashboard must be used within a DashboardProvider');
  }
  return ctx;
}
