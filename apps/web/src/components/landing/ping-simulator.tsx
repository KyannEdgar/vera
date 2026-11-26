'use client';

import React, { useState } from 'react';
import { Magnet } from '@/components/react-bits/interactions/magnet';
import { ClickSpark } from '@/components/react-bits/interactions/click-spark';
import MagicBento, { type MagicBentoItem } from '@/components/MagicBento';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  CheckmarkBadge01Icon,
  Clock01Icon,
  Globe02Icon,
  Shield01Icon,
  ShieldAlertIcon,
  AlertCircleIcon,
} from '@hugeicons/core-free-icons';
import { Play, Wifi } from 'lucide-react';

export function PingSimulator() {
  const [url, setUrl] = useState('https://google.com');
  const [method, setMethod] = useState<'GET' | 'HEAD'>('GET');
  const [isProbing, setIsProbing] = useState(false);
  const [result, setResult] = useState<{
    status: number;
    latencyMs: number;
    ip: string;
    tls: string;
    isSsrfBlocked: boolean;
    error: string;
  }>({
    status: 200,
    latencyMs: 28,
    ip: '142.250.185.206',
    tls: 'TLS 1.3',
    isSsrfBlocked: false,
    error: '',
  });

  const runProbe = (targetUrl?: string) => {
    const currentUrl = targetUrl || url;
    setIsProbing(true);

    setTimeout(() => {
      // Check for private / SSRF targets
      const lower = currentUrl.toLowerCase();
      const isSsrf =
        lower.includes('127.0.0.1') ||
        lower.includes('localhost') ||
        lower.includes('169.254') ||
        lower.includes('192.168') ||
        lower.includes('10.') ||
        lower.includes('172.16.');

      if (isSsrf) {
        setResult({
          status: 400,
          latencyMs: 2,
          ip: 'REJECTED',
          tls: 'ABORTED',
          isSsrfBlocked: true,
          error: 'SSRF BLOCKED: Target resolved to private network / IMDS address.',
        });
      } else {
        const randomLatency = Math.floor(Math.random() * 20) + 24;
        setResult({
          status: 200,
          latencyMs: randomLatency,
          ip: '142.250.185.206',
          tls: 'TLS 1.3',
          isSsrfBlocked: false,
          error: '',
        });
      }
      setIsProbing(false);
    }, 600);
  };

  const bentoItems: MagicBentoItem[] = [
    {
      id: 'status',
      icon: (
        <HugeiconsIcon
          icon={result.isSsrfBlocked ? AlertCircleIcon : CheckmarkBadge01Icon}
          size={16}
          className={result.isSsrfBlocked ? 'text-rose-400' : 'text-emerald-400'}
        />
      ),
      label: 'STATUS',
      title: result.isSsrfBlocked ? '400 BLOCKED' : `${result.status} OK`,
      description: result.isSsrfBlocked
        ? 'Anti-SSRF rule triggered'
        : 'HTTP handshake success',
    },
    {
      id: 'latency',
      icon: <HugeiconsIcon icon={Clock01Icon} size={16} className="text-zinc-300" />,
      label: 'LATENCY',
      title: `${result.latencyMs} ms`,
      description: result.isSsrfBlocked
        ? 'Pre-flight drop'
        : 'Global edge response',
    },
    {
      id: 'ip',
      icon: <HugeiconsIcon icon={Globe02Icon} size={16} className="text-zinc-300" />,
      label: 'RESOLVED IP',
      title: result.ip,
      description: result.isSsrfBlocked
        ? 'IMDS prohibited'
        : 'Anycast routing',
    },
    {
      id: 'security',
      icon: (
        <HugeiconsIcon
          icon={result.isSsrfBlocked ? ShieldAlertIcon : Shield01Icon}
          size={16}
          className={result.isSsrfBlocked ? 'text-rose-400' : 'text-zinc-300'}
        />
      ),
      label: 'SECURITY',
      title: result.isSsrfBlocked ? 'IMDS BLOCKED' : result.tls,
      description: result.isSsrfBlocked
        ? 'Threat mitigation'
        : 'Strict ALPN verified',
    },
  ];

  return (
    <div className="w-full max-w-4xl mx-auto rounded-2xl glass-panel p-5 md:p-6 border-white/10 shadow-2xl relative">
      {/* Input controls */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="flex items-center w-full bg-zinc-950/80 border border-white/10 rounded-xl px-3 py-2.5 focus-within:border-white/30 transition-colors">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as 'GET' | 'HEAD')}
            className="bg-transparent text-xs font-mono text-zinc-300 font-semibold outline-none pr-3 border-r border-white/10 cursor-pointer"
          >
            <option value="GET" className="bg-zinc-900 text-zinc-100">
              GET
            </option>
            <option value="HEAD" className="bg-zinc-900 text-zinc-100">
              HEAD
            </option>
          </select>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://google.com"
            className="w-full bg-transparent px-3 text-sm font-mono text-zinc-100 placeholder:text-zinc-600 outline-none"
          />
        </div>

        <Magnet strength={0.25} className="w-full sm:w-auto">
          <ClickSpark sparkColor="#ffffff">
            <button
              onClick={() => runProbe()}
              disabled={isProbing}
              data-swarm-target="true"
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold font-mono tracking-wider text-zinc-950 bg-white hover:bg-zinc-200 disabled:opacity-50 transition-all shadow-md shadow-white/10 hover:shadow-white/20 active:scale-95 whitespace-nowrap cursor-pointer"
            >
              {isProbing ? (
                <>
                  <Wifi className="w-3.5 h-3.5" />
                  <span>PROBING...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>PROBE NOW</span>
                </>
              )}
            </button>
          </ClickSpark>
        </Magnet>
      </div>

      {/* Quick suggestions */}
      <div className="mt-3 flex items-center gap-2 text-xs font-mono text-zinc-400 overflow-x-auto pb-1">
        <span className="text-zinc-500">Try:</span>
        <button
          type="button"
          onClick={() => {
            setUrl('https://google.com');
            runProbe('https://google.com');
          }}
          className="hover:text-white underline underline-offset-2 transition-colors cursor-pointer"
        >
          google.com (200 OK)
        </button>
        <span className="text-zinc-600">•</span>
        <button
          type="button"
          onClick={() => {
            setUrl('http://169.254.169.254/latest/meta-data');
            runProbe('http://169.254.169.254/latest/meta-data');
          }}
          className="hover:text-white underline underline-offset-2 transition-colors cursor-pointer"
        >
          169.254.169.254 (Test Anti-SSRF)
        </button>
      </div>

      {/* Live Result Telemetry Feed with Magic Bento (Zero CLS container) */}
      <div className="mt-5 relative min-h-[140px] rounded-2xl overflow-hidden">
        {/* Subtle probing overlay during active probe */}
        {isProbing && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-zinc-950/60 backdrop-blur-sm rounded-2xl border border-white/10 transition-opacity">
            <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-zinc-900/90 border border-white/15 text-xs font-mono font-medium text-white shadow-xl">
              <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
              <span>PROBING EDGE NODE...</span>
            </div>
          </div>
        )}

        <MagicBento
          items={bentoItems}
          columns={4}
          rowHeight={140}
          gap={12}
          radius={16}
          enableBorderGlow={true}
          enableSpotlight={true}
          spotlightRadius={300}
          clickEffect={true}
          enableStars={false}
          particleCount={24}
          enableTilt={false}
          enableMagnetism={false}
          textAutoHide={false}
          intro={true}
        />
      </div>
    </div>
  );
}
