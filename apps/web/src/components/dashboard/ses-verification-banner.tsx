'use client';

import React, { useState } from 'react';
import { MailCheck, RefreshCw, Send } from 'lucide-react';
import { useDashboard } from './dashboard-context';

interface SesVerificationBannerProps {
  targetEmail?: string;
  compact?: boolean;
}

/**
 * Prompts users in AWS SES Sandbox mode to verify their alert recipient email with one click.
 */
export function SesVerificationBanner({ targetEmail, compact = false }: SesVerificationBannerProps) {
  const { account, requestEmailVerification, refreshAccountVerification } = useDashboard();
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const { emailVerification, email: accountEmail } = account;
  if (!emailVerification.sandboxMode || emailVerification.verified) {
    return null;
  }

  const effectiveEmail = targetEmail?.trim() || accountEmail;
  const hasValidTarget = Boolean(effectiveEmail && effectiveEmail.includes('@'));

  const handleSend = async () => {
    setFeedback(null);
    setSending(true);
    const res = await requestEmailVerification(hasValidTarget ? effectiveEmail : undefined);
    setSending(false);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error });
      return;
    }
    setFeedback({
      kind: 'ok',
      text:
        res.data.message ||
        `Verification link sent to ${res.data.email}. Check your inbox, then click Refresh Status.`,
    });
  };

  const handleRefresh = async () => {
    setFeedback(null);
    setRefreshing(true);
    await refreshAccountVerification();
    setRefreshing(false);
  };

  return (
    <div
      className={`rounded-xl border border-amber-400/35 bg-amber-950/35 font-satoshi text-xs ${
        compact ? 'p-3 space-y-2' : 'p-3.5 sm:p-4 space-y-2.5'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-start gap-2 min-w-0">
          <MailCheck className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-amber-100">
                Email alerts require one-time AWS SES verification in Sandbox mode
              </span>
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                {emailVerification.status}
              </span>
            </div>
            {hasValidTarget && (
              <p className="text-[11px] font-medium text-amber-200/80 break-all">
                Recipient: <span className="font-mono font-semibold text-white">{effectiveEmail}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={sending || refreshing || !hasValidTarget}
            onClick={handleSend}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-zinc-950 font-satoshi text-[11px] font-extrabold transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-3 h-3" />
            <span>{sending ? 'Sending...' : 'Send Verification Email'}</span>
          </button>

          <button
            type="button"
            disabled={refreshing || sending}
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-50 border border-white/15 text-white font-satoshi text-[11px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Status'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <p
          className={`text-[11px] font-semibold leading-relaxed ${
            feedback.kind === 'err' ? 'text-rose-300' : 'text-emerald-300'
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}
