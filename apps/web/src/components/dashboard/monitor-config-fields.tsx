'use client';

import React from 'react';
import { Bell, Clock, Mail, ShieldAlert, Globe } from 'lucide-react';
import type { FailureThreshold, PlanLimits } from '@vera/shared';
import type { SurfaceMode } from './dashboard-context';
import { SesVerificationBanner } from './ses-verification-banner';

const ALL_INTERVALS = [1, 5, 15, 30, 60] as const;
const FAILURE_THRESHOLD_OPTIONS: FailureThreshold[] = [1, 2, 3, 5];
export const SLOW_THRESHOLD_OPTIONS = [250, 400, 600, 800, 1500] as const;

export interface MonitorFormValues {
  name: string;
  url: string;
  method: 'GET' | 'HEAD';
  intervalMinutes: (typeof ALL_INTERVALS)[number];
  timeoutMs: number;
  alertEnabled: boolean;
  alertEmailsText: string;
  failureThreshold: FailureThreshold;
  slowThresholdMs: number;
}

/**
 * Clamps a slow threshold to the highest preset strictly below `timeoutMs` when invalid.
 */
export function clampSlowThresholdMs(slowThresholdMs: number, timeoutMs: number): number {
  if (slowThresholdMs < timeoutMs) return slowThresholdMs;
  const validOptions = SLOW_THRESHOLD_OPTIONS.filter((ms) => ms < timeoutMs);
  return validOptions[validOptions.length - 1] ?? Math.max(100, timeoutMs - 100);
}

/**
 * Validates cross-field monitor constraints (slow threshold < timeout and alert emails).
 */
export function validateMonitorForm(
  values: MonitorFormValues,
  maxAlertEmailsPerMonitor: number
): { ok: true; emails: string[] } | { ok: false; error: string } {
  if (values.slowThresholdMs >= values.timeoutMs) {
    return {
      ok: false,
      error: `Slow response threshold (${values.slowThresholdMs}ms) must be lower than Request Timeout (${values.timeoutMs}ms).`,
    };
  }
  return parseAlertEmailsText(values.alertEmailsText, maxAlertEmailsPerMonitor);
}

export function parseAlertEmailsText(
  raw: string,
  maxEmails: number
): { ok: true; emails: string[] } | { ok: false; error: string } {
  const tokens = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const unique: string[] = [];
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  for (const token of tokens) {
    if (!emailRegex.test(token)) {
      return { ok: false, error: `Invalid alert email address: "${token}"` };
    }
    const lower = token.toLowerCase();
    if (!unique.includes(lower)) {
      unique.push(lower);
    }
  }

  if (unique.length > maxEmails) {
    return {
      ok: false,
      error: `Your current plan allows up to ${maxEmails} alert email(s) per monitor.`,
    };
  }

  return { ok: true, emails: unique };
}

interface MonitorConfigFieldsProps {
  values: MonitorFormValues;
  onChange: (patch: Partial<MonitorFormValues>) => void;
  surfaceMode: SurfaceMode;
  limits: PlanLimits;
  accountEmail: string;
}

export function MonitorConfigFields({
  values,
  onChange,
  surfaceMode,
  limits,
  accountEmail,
}: MonitorConfigFieldsProps) {
  const inputSurface =
    surfaceMode === 'glass'
      ? 'bg-white/[0.06] backdrop-blur-md border-white/15 focus:border-purple-400'
      : 'bg-[#0e0d12] border-white/10 focus:border-purple-500';

  const sectionSurface =
    surfaceMode === 'glass'
      ? 'bg-white/[0.04] border-white/12'
      : 'bg-[#0e0d12] border-white/10';

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
      {/* Left Column: Target & Timing */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-satoshi font-bold text-zinc-200">Name</label>
          <input
            type="text"
            required
            value={values.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="e.g. Payment Ledger API"
            className={`w-full px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-satoshi font-semibold text-white placeholder:text-zinc-500 outline-none transition-all ${inputSurface}`}
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-satoshi font-bold text-zinc-200">Endpoint URL</label>
          <div className="relative flex items-center">
            <Globe className="w-4 h-4 absolute left-3.5 text-zinc-400 z-10 pointer-events-none" />
            <input
              type="url"
              required
              value={values.url}
              onChange={(e) => onChange({ url: e.target.value })}
              placeholder="https://api.example.com/health"
              className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs sm:text-sm font-mono font-medium text-white placeholder:text-zinc-500 outline-none transition-all ${inputSurface}`}
            />
          </div>
        </div>

        {/* Method + Plan-Gated Probe Interval */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-satoshi font-bold text-zinc-200">Method</label>
            <div className="grid grid-cols-2 gap-2">
              {(['GET', 'HEAD'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChange({ method: m })}
                  className={`py-2 rounded-xl text-xs font-satoshi font-extrabold border transition-all cursor-pointer ${
                    values.method === m
                      ? 'bg-purple-600/30 border-purple-400 text-purple-100'
                      : `${inputSurface} text-zinc-400 hover:text-white`
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-satoshi font-bold text-zinc-200">Interval</label>
              <span className="text-[11px] font-satoshi font-bold text-zinc-400">
                {limits.label} min {Math.min(...limits.allowedIntervalsMinutes)}m
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALL_INTERVALS.map((min) => {
                const allowed = limits.allowedIntervalsMinutes.includes(min);
                const selected = values.intervalMinutes === min;
                return (
                  <button
                    key={min}
                    type="button"
                    disabled={!allowed}
                    onClick={() => allowed && onChange({ intervalMinutes: min })}
                    title={allowed ? `Every ${min}m` : 'Available on Pro & Team plans (Coming Soon)'}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-satoshi font-bold tabular-nums transition-all ${
                      selected
                        ? 'bg-purple-600/30 border-purple-400 text-white cursor-pointer'
                        : allowed
                          ? `${inputSurface} text-zinc-300 hover:text-white cursor-pointer`
                          : 'bg-black/35 border-white/5 text-zinc-600 cursor-not-allowed'
                    }`}
                  >
                    <span>{min}m</span>
                    {!allowed && (
                      <span className="text-[9px] uppercase tracking-wider px-1 py-0.5 rounded bg-purple-500/20 text-purple-300 font-extrabold">
                        Pro
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Timeout Slider */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-satoshi font-bold">
            <span className="text-zinc-200">Request Timeout</span>
            <span className="text-purple-300 tabular-nums">{values.timeoutMs}ms</span>
          </div>
          <input
            type="range"
            min={1000}
            max={10000}
            step={500}
            value={values.timeoutMs}
            onChange={(e) => {
              const nextTimeoutMs = Number(e.target.value);
              const patch: Partial<MonitorFormValues> = { timeoutMs: nextTimeoutMs };
              if (values.slowThresholdMs >= nextTimeoutMs) {
                patch.slowThresholdMs = clampSlowThresholdMs(values.slowThresholdMs, nextTimeoutMs);
              }
              onChange(patch);
            }}
            className="w-full accent-purple-500 cursor-pointer"
          />
        </div>

        {/* Per-Monitor Slow Response Threshold */}
        <div className={`p-3.5 rounded-xl border space-y-2.5 ${sectionSurface}`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-satoshi font-bold text-zinc-200">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span>Slow Response Threshold</span>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 font-satoshi text-[11px] font-bold text-amber-300 tabular-nums">
              {values.slowThresholdMs}ms
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SLOW_THRESHOLD_OPTIONS.map((ms) => {
              const disabled = ms >= values.timeoutMs;
              const selected = values.slowThresholdMs === ms && !disabled;
              return (
                <button
                  key={ms}
                  type="button"
                  disabled={disabled}
                  title={
                    disabled
                      ? 'Must be lower than Request Timeout'
                      : `Flag responses at or above ${ms}ms as slow`
                  }
                  onClick={() => !disabled && onChange({ slowThresholdMs: ms })}
                  className={`px-2.5 py-1 rounded-lg border font-satoshi text-xs font-bold tabular-nums transition-colors ${
                    disabled
                      ? 'bg-black/20 border-white/5 text-zinc-500 opacity-35 cursor-not-allowed'
                      : selected
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200 cursor-pointer'
                        : 'bg-black/30 border-white/10 text-zinc-400 hover:text-white cursor-pointer'
                  }`}
                >
                  {ms}ms
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Alerting & Security */}
      <div className="space-y-4">
        <div className={`p-3.5 rounded-xl border space-y-3 ${sectionSurface}`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Bell className="w-3.5 h-3.5 text-purple-400" />
              <div>
                <div className="text-xs font-satoshi font-bold text-white">
                  Email Outage Alerting
                </div>
                <div className="text-[11px] font-satoshi font-medium text-zinc-400">
                  Notify only after consecutive failures
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={values.alertEnabled}
              onClick={() => onChange({ alertEnabled: !values.alertEnabled })}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                values.alertEnabled
                  ? 'bg-purple-600 border-purple-400'
                  : 'bg-zinc-800 border-white/15'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  values.alertEnabled ? 'translate-x-5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {values.alertEnabled && (
            <div className="space-y-3 pt-2 border-t border-white/10">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-satoshi font-bold">
                  <span className="text-zinc-200">Alert Email(s)</span>
                  <span className="text-[11px] text-zinc-400 font-semibold">
                    Max {limits.maxAlertEmailsPerMonitor} ({limits.label})
                  </span>
                </div>
                <div className="relative flex items-center">
                  <Mail className="w-3.5 h-3.5 absolute left-3 text-zinc-400 pointer-events-none" />
                  <input
                    type="text"
                    value={values.alertEmailsText}
                    onChange={(e) => onChange({ alertEmailsText: e.target.value })}
                    placeholder={`Defaults to ${accountEmail}`}
                    className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs font-satoshi font-semibold text-white placeholder:text-zinc-500 outline-none transition-all ${inputSurface}`}
                  />
                </div>
                <p className="text-[11px] font-satoshi font-medium text-zinc-400">
                  Leave blank to alert your account email ({accountEmail}).
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-satoshi font-bold">
                  <span className="text-zinc-200">Consecutive Failures Before Alert</span>
                  <span className="text-purple-300 tabular-nums">
                    {values.failureThreshold} check{values.failureThreshold === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {FAILURE_THRESHOLD_OPTIONS.map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => onChange({ failureThreshold: count })}
                      className={`py-1.5 rounded-lg border font-satoshi text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        values.failureThreshold === count
                          ? 'bg-purple-600/30 border-purple-400 text-white'
                          : 'bg-black/30 border-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {count}×
                    </button>
                  ))}
                </div>
              </div>

              <SesVerificationBanner
                compact
                targetEmail={
                  values.alertEmailsText.split(',')[0]?.trim() || accountEmail
                }
              />
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-xl bg-purple-950/30 border border-purple-500/30 flex items-start gap-2.5 text-xs font-satoshi font-medium text-zinc-200">
          <ShieldAlert className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
          <span>RFC 1918 &amp; AWS IMDS CIDR pre-resolution check enforced.</span>
        </div>
      </div>
    </div>
  );
}
