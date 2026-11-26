'use client';

import React from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Alert02Icon,
  CheckmarkCircle02Icon,
  Shield01Icon,
} from '@hugeicons/core-free-icons';
import { useDashboard } from './dashboard-context';

export function TlsHealthTool({ isMaximized = false }: { isMaximized?: boolean }) {
  const { selectedMonitor } = useDashboard();
  if (!selectedMonitor) return null;

  const tls = selectedMonitor.tlsHealth;

  if (!tls) {
    return (
      <div
        className={`${
          isMaximized ? 'flex-1 min-h-[340px]' : 'h-[175px]'
        } rounded-xl bg-black/35 border border-dashed border-white/15 flex flex-col items-center justify-center gap-1.5 text-center px-4`}
      >
        <p className="font-satoshi text-sm font-bold text-zinc-200">
          Awaiting TLS handshake telemetry
        </p>
        <p className="font-satoshi text-xs font-medium text-zinc-400">
          Certificate leaf issuer, expiry, and ALPN protocol appear on first check.
        </p>
      </div>
    );
  }

  const expiringSoon = tls.validDaysRemaining <= 14;
  const expired = tls.validDaysRemaining <= 0;

  return (
    <div
      className={`font-satoshi text-xs sm:text-sm font-semibold tabular-nums ${
        isMaximized ? 'flex-1 flex flex-col justify-center gap-4 max-w-3xl mx-auto w-full' : 'space-y-3'
      }`}
    >
      <div
        className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border ${
          expired
            ? 'bg-rose-500/15 border-rose-500/45 text-rose-100'
            : expiringSoon
              ? 'bg-amber-500/15 border-amber-400/45 text-amber-100'
              : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-100'
        }`}
      >
        <div className="flex items-center gap-2">
          <HugeiconsIcon
            icon={expired || expiringSoon ? Alert02Icon : CheckmarkCircle02Icon}
            size={15}
            strokeWidth={2.2}
          />
          <span className="font-bold">
            {expired
              ? 'Certificate Expired'
              : expiringSoon
                ? `Expires in ${tls.validDaysRemaining}d`
                : `${tls.validDaysRemaining}d remaining`}
          </span>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-black/30 text-[11px] font-bold">
          {tls.tlsVersion}
        </span>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/35 border border-white/10">
          <span className="text-zinc-300">Issuer</span>
          <span className="text-white font-bold truncate max-w-[200px]" title={tls.issuer}>
            {tls.issuer}
          </span>
        </div>

        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/35 border border-white/10">
          <span className="text-zinc-300">Protocol</span>
          <span className="inline-flex items-center gap-1.5 text-purple-300 font-bold">
            <HugeiconsIcon icon={Shield01Icon} size={13} strokeWidth={2} />
            <span>{tls.tlsVersion} Strict</span>
          </span>
        </div>

        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/35 border border-white/10">
          <span className="text-zinc-300">ALPN</span>
          <span className="text-cyan-300 font-bold">{tls.alpn}</span>
        </div>
      </div>
    </div>
  );
}
