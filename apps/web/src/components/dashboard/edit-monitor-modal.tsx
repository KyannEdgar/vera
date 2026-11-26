'use client';

import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useDashboard } from './dashboard-context';
import { ProbeModalShell } from './probe-modal-shell';
import {
  MonitorConfigFields,
  clampSlowThresholdMs,
  validateMonitorForm,
  type MonitorFormValues,
} from './monitor-config-fields';

export function EditMonitorModal() {
  const { editingMonitor, closeEditModal, updateMonitor, deleteMonitor, surfaceMode, account } =
    useDashboard();

  const [values, setValues] = useState<MonitorFormValues>({
    name: '',
    url: '',
    method: 'GET',
    intervalMinutes: 30,
    timeoutMs: 5000,
    alertEnabled: true,
    alertEmailsText: '',
    failureThreshold: 2,
    slowThresholdMs: 400,
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!editingMonitor) return;
    const clampedInterval = ([1, 5, 15, 30, 60] as const).includes(
      editingMonitor.intervalMinutes as 1 | 5 | 15 | 30 | 60
    )
      ? (editingMonitor.intervalMinutes as 1 | 5 | 15 | 30 | 60)
      : 30;
    const minAllowed = (Math.min(...account.limits.allowedIntervalsMinutes) || 30) as
      | 1
      | 5
      | 15
      | 30
      | 60;
    const effectiveInterval = account.limits.allowedIntervalsMinutes.includes(clampedInterval)
      ? clampedInterval
      : minAllowed;

    setValues({
      name: editingMonitor.name,
      url: editingMonitor.url,
      method: editingMonitor.method,
      intervalMinutes: effectiveInterval,
      timeoutMs: editingMonitor.timeoutMs,
      alertEnabled: editingMonitor.alertEnabled ?? true,
      alertEmailsText: (editingMonitor.alertEmails ?? []).join(', '),
      failureThreshold: editingMonitor.failureThreshold ?? 2,
      slowThresholdMs: clampSlowThresholdMs(
        editingMonitor.slowThresholdMs ?? 400,
        editingMonitor.timeoutMs
      ),
    });
    setErrorMsg(null);
    setConfirmDelete(false);
  }, [editingMonitor, account.limits.allowedIntervalsMinutes]);

  const handleSubmit = async (e: React.FormEvent, requestClose: () => void) => {
    e.preventDefault();
    if (!editingMonitor) return;
    setErrorMsg(null);

    const validation = validateMonitorForm(values, account.limits.maxAlertEmailsPerMonitor);
    if (!validation.ok) {
      setErrorMsg(validation.error);
      return;
    }

    const id = editingMonitor.id;
    setSubmitting(true);
    const res = await updateMonitor(id, {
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

  const handleDeleteConfirm = async (requestClose: () => void) => {
    if (!editingMonitor) return;
    const id = editingMonitor.id;
    setSubmitting(true);
    const res = await deleteMonitor(id);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      setConfirmDelete(false);
      return;
    }
    requestClose();
  };

  return (
    <ProbeModalShell
      open={Boolean(editingMonitor)}
      onClose={closeEditModal}
      surfaceMode={surfaceMode}
      title="Probe Details & Config"
      subtitle={editingMonitor ? `ID: ${editingMonitor.id}` : ''}
      titleBadge={
        editingMonitor && (
          <span className="px-2 py-0.5 rounded-md bg-white/[0.07] border border-white/10 font-satoshi text-[11px] font-bold text-zinc-200">
            {editingMonitor.status}
          </span>
        )
      }
    >
      {(requestClose) =>
        editingMonitor && (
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

            {confirmDelete ? (
              <div className="p-3.5 rounded-xl bg-rose-950/90 border border-rose-500/60 flex flex-wrap items-center justify-between gap-3">
                <span className="font-satoshi text-xs font-bold text-rose-100">
                  Delete &ldquo;{editingMonitor.name}&rdquo; permanently?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 font-satoshi text-xs font-bold text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDeleteConfirm(requestClose)}
                    className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 font-satoshi text-xs font-bold text-white cursor-pointer"
                  >
                    {submitting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-satoshi font-bold text-rose-300 hover:text-rose-200 hover:bg-rose-500/15 border border-rose-500/25 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Probe</span>
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => requestClose()}
                    className="px-4 py-2 rounded-xl text-xs font-satoshi font-bold text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 rounded-xl text-xs font-satoshi font-extrabold tracking-wide text-zinc-950 bg-white hover:bg-zinc-200 disabled:opacity-45 transition-all cursor-pointer"
                  >
                    {submitting ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            )}
          </form>
        )
      }
    </ProbeModalShell>
  );
}
