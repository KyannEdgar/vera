'use client';

import React, { useEffect, useState } from 'react';
import { useDashboard } from './dashboard-context';
import { ProbeModalShell } from './probe-modal-shell';
import {
  MonitorConfigFields,
  validateMonitorForm,
  type MonitorFormValues,
} from './monitor-config-fields';

function buildDefaultFormValues(minInterval: 1 | 5 | 15 | 30 | 60): MonitorFormValues {
  return {
    name: '',
    url: '',
    method: 'GET',
    intervalMinutes: minInterval,
    timeoutMs: 5000,
    alertEnabled: true,
    alertEmailsText: '',
    failureThreshold: 2,
    slowThresholdMs: 400,
  };
}

export function CreateMonitorModal() {
  const { isCreateOpen, closeCreateModal, addMonitor, surfaceMode, account } = useDashboard();
  const minAllowedInterval = (Math.min(...account.limits.allowedIntervalsMinutes) || 30) as
    | 1
    | 5
    | 15
    | 30
    | 60;

  const [values, setValues] = useState<MonitorFormValues>(() =>
    buildDefaultFormValues(minAllowedInterval)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isCreateOpen) return;
    setValues(buildDefaultFormValues(minAllowedInterval));
    setErrorMsg(null);
  }, [isCreateOpen, minAllowedInterval]);

  const atMonitorCap = account.monitorsCount >= account.limits.maxMonitors;

  const handleSubmit = async (e: React.FormEvent, requestClose: () => void) => {
    e.preventDefault();
    setErrorMsg(null);

    const validation = validateMonitorForm(values, account.limits.maxAlertEmailsPerMonitor);
    if (!validation.ok) {
      setErrorMsg(validation.error);
      return;
    }

    setSubmitting(true);
    const res = await addMonitor({
      name: values.name,
      url: values.url,
      method: values.method,
      intervalMinutes: values.intervalMinutes,
      timeoutMs: values.timeoutMs,
      alertEnabled: values.alertEnabled,
      alertEmails: validation.emails,
      failureThreshold: values.failureThreshold,
      slowThresholdMs: values.slowThresholdMs,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    requestClose();
  };

  return (
    <ProbeModalShell
      open={isCreateOpen}
      onClose={closeCreateModal}
      surfaceMode={surfaceMode}
      title="New Probe"
      subtitle={`EventBridge check target · ${account.monitorsCount}/${account.limits.maxMonitors} active`}
    >
      {(requestClose) => (
        <>
          {atMonitorCap && (
            <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 font-satoshi text-xs font-semibold text-amber-200">
              {account.limits.label} tier limit reached ({account.limits.maxMonitors}/
              {account.limits.maxMonitors} monitors). Delete an existing probe or upgrade when Pro
              launches.
            </div>
          )}

          <form onSubmit={(e) => handleSubmit(e, requestClose)} className="space-y-5">
            <MonitorConfigFields
              values={values}
              onChange={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
              surfaceMode={surfaceMode}
              limits={account.limits}
              accountEmail={account.email}
            />

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-950/75 border border-rose-500/50 font-satoshi text-xs font-bold text-rose-200">
                {errorMsg}
              </div>
            )}

            <div className="pt-3 flex items-center justify-end gap-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => requestClose()}
                className="px-4 py-2 rounded-xl text-xs font-satoshi font-bold text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || atMonitorCap}
                className="px-5 py-2 rounded-xl text-xs font-satoshi font-extrabold tracking-wide text-zinc-950 bg-white hover:bg-zinc-200 disabled:opacity-45 transition-all cursor-pointer disabled:cursor-not-allowed"
              >
                {submitting ? 'Creating...' : 'Create Probe'}
              </button>
            </div>
          </form>
        </>
      )}
    </ProbeModalShell>
  );
}
