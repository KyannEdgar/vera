'use client';

import React from 'react';
import { useDashboard } from './dashboard-context';

export function TimingBreakdownTool({ isMaximized = false }: { isMaximized?: boolean }) {
  const { selectedMonitor } = useDashboard();
  if (!selectedMonitor) return null;

  const timing = selectedMonitor.timing;

  if (!timing) {
    return (
      <div
        className={`${
          isMaximized ? 'flex-1 min-h-[340px]' : 'h-[175px]'
        } rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4`}
      >
        <p className="font-satoshi text-sm font-bold text-zinc-200">
          Awaiting first probe sample
        </p>
        <p className="font-satoshi text-xs font-medium text-zinc-400">
          DNS, TCP, TLS, and TTFB timings populate after first handshake.
        </p>
      </div>
    );
  }

  const total = Math.max(1, timing.dnsMs + timing.tcpMs + timing.tlsMs + timing.ttfbMs);
  const phases = [
    { label: 'DNS Lookup', ms: timing.dnsMs, color: 'bg-cyan-400', text: 'text-cyan-300' },
    { label: 'TCP Connect', ms: timing.tcpMs, color: 'bg-blue-400', text: 'text-blue-300' },
    { label: 'TLS Handshake', ms: timing.tlsMs, color: 'bg-purple-400', text: 'text-purple-300' },
    {
      label: 'TTFB',
      ms: timing.ttfbMs,
      color: timing.ttfbMs >= 400 ? 'bg-amber-400' : 'bg-emerald-400',
      text: timing.ttfbMs >= 400 ? 'text-amber-300' : 'text-emerald-300',
    },
  ];

  return (
    <div
      className={`font-satoshi text-xs sm:text-sm font-semibold tabular-nums ${
        isMaximized ? 'flex-1 flex flex-col justify-center gap-5 max-w-3xl mx-auto w-full' : 'space-y-4'
      }`}
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-300">Request Waterfall</span>
          <span className="font-bold text-white">{total}ms total</span>
        </div>
        <div className="w-full h-3.5 rounded-full bg-white/[0.06] overflow-hidden flex gap-0.5 p-0.5">
          {phases.map((p) => (
            <div
              key={p.label}
              title={`${p.label}: ${p.ms}ms`}
              className={`h-full rounded-full ${p.color}`}
              style={{ width: `${Math.max(4, Math.round((p.ms / total) * 100))}%` }}
            />
          ))}
        </div>
      </div>

      <div className="space-y-2">
        {phases.map((phase) => {
          const pct = Math.round((phase.ms / total) * 100);
          return (
            <div
              key={phase.label}
              className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/35 border border-white/10"
            >
              <div className="flex items-center gap-2.5">
                <span className={`h-2 w-2 rounded-full ${phase.color}`} />
                <span className="text-zinc-200">{phase.label}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-zinc-400 text-xs">{pct}%</span>
                <span className={`font-bold ${phase.text}`}>{phase.ms}ms</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
