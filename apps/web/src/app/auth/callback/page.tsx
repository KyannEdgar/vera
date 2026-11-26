'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import { exchangeAuthorizationCode, startGoogleSignIn } from '@/lib/auth';

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [errorState, setErrorState] = useState<string | null>(null);

  useEffect(() => {
    const error = searchParams.get('error');
    const errorDescription = searchParams.get('error_description');
    const code = searchParams.get('code');

    if (error) {
      setErrorState(errorDescription || error);
      return;
    }

    if (!code) {
      setErrorState('Missing OAuth authorization code. Please sign in again.');
      return;
    }

    let cancelled = false;

    async function completeAuth(authCode: string) {
      try {
        await exchangeAuthorizationCode(authCode);
        if (!cancelled) {
          router.replace('/dashboard');
        }
      } catch (err) {
        if (!cancelled) {
          setErrorState(
            err instanceof Error
              ? err.message
              : 'Unable to complete Cognito authentication. Please try again.'
          );
        }
      }
    }

    void completeAuth(code);

    return () => {
      cancelled = true;
    };
  }, [router, searchParams]);

  if (errorState) {
    return (
      <div className="w-full max-w-md rounded-2xl bg-[#121116] border border-white/10 p-8 shadow-2xl text-center space-y-5">
        <div className="mx-auto w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400">
          <AlertCircle className="w-5 h-5" />
        </div>
        <div className="space-y-2">
          <h1 className="font-satoshi text-xl font-bold text-white tracking-tight">
            Authentication Failed
          </h1>
          <p className="font-satoshi text-sm font-medium text-zinc-300 leading-relaxed break-words">
            {errorState}
          </p>
        </div>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white font-satoshi text-xs font-bold transition-colors"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
            <span>GO BACK</span>
          </Link>
          <button
            type="button"
            onClick={() => void startGoogleSignIn()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-zinc-950 hover:bg-zinc-100 font-satoshi text-xs font-extrabold tracking-wide transition-all active:scale-95 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 stroke-[2.4]" />
            <span>Try Sign-In Again</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div className="flex items-center gap-2.5">
        <span className="font-satoshi text-2xl font-bold tracking-tight text-white">
          vera
        </span>
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-400" />
        </span>
      </div>
      <p className="font-satoshi text-base font-bold text-zinc-200 tracking-tight">
        Authenticating...
      </p>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <main className="min-h-screen w-full bg-[#090714] text-zinc-100 flex items-center justify-center p-6">
      <Suspense
        fallback={
          <p className="font-satoshi text-base font-bold text-zinc-200 tracking-tight">
            Authenticating...
          </p>
        }
      >
        <AuthCallbackContent />
      </Suspense>
    </main>
  );
}
