'use client';

import React from 'react';
import Folder from '@/components/Folder';
import Particles from '@/components/Particles';
import MagicBento, { type MagicBentoItem } from '@/components/MagicBento';
import { HugeiconsIcon } from '@hugeicons/react';
import { Shield01Icon, Clock01Icon, ZapIcon } from '@hugeicons/core-free-icons';

export function AppShowcase() {
  const monitorFolderItems = [
    {
      title: 'Production API Gateway',
      content: (
        <div className="folder-doc p-3 flex flex-col justify-between h-full font-mono text-black select-none">
          <div>
            <div className="flex items-center justify-between font-bold text-xs text-black border-b border-zinc-200 pb-1">
              <span>Production API</span>
              <span className="px-1 py-0.5 rounded text-[7.5px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                UP • 200
              </span>
            </div>
            <div className="mt-1 text-[9px] font-semibold text-zinc-600 truncate">
              https://api.acme.corp/v1/health
            </div>
          </div>

          <div className="space-y-1 text-[9px] font-semibold text-zinc-800 bg-zinc-100/90 p-2 rounded border border-zinc-300">
            <div className="flex justify-between">
              <span className="text-zinc-600">Latency:</span>
              <span className="font-bold text-emerald-800">18ms</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">Cadence:</span>
              <span>1-min EventBridge</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">Shield:</span>
              <span className="text-indigo-800 font-bold">Anti-SSRF Active</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Singapore Edge Auth',
      content: (
        <div className="folder-doc p-3 flex flex-col justify-between h-full font-mono text-black select-none">
          <div>
            <div className="flex items-center justify-between font-bold text-xs text-black border-b border-zinc-200 pb-1">
              <span>Cognito Auth</span>
              <span className="px-1 py-0.5 rounded text-[7.5px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                UP • 200
              </span>
            </div>
            <div className="mt-1 text-[9px] font-semibold text-zinc-600 truncate">
              https://auth.acme.corp/oauth2
            </div>
          </div>

          <div className="space-y-1 text-[9px] font-semibold text-zinc-800 bg-zinc-100/90 p-2 rounded border border-zinc-300">
            <div className="flex justify-between">
              <span className="text-zinc-600">Latency:</span>
              <span className="font-bold text-emerald-800">24ms</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">Region:</span>
              <span>ap-southeast-1</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">TLS:</span>
              <span>TLS 1.3 Strict</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Payment Webhook Ping',
      content: (
        <div className="folder-doc p-3 flex flex-col justify-between h-full font-mono text-black select-none">
          <div>
            <div className="flex items-center justify-between font-bold text-xs text-black border-b border-zinc-200 pb-1">
              <span>Payment Webhook</span>
              <span className="px-1 py-0.5 rounded text-[7.5px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                UP • 200
              </span>
            </div>
            <div className="mt-1 text-[9px] font-semibold text-zinc-600 truncate">
              https://pay.acme.corp/webhook
            </div>
          </div>

          <div className="space-y-1 text-[9px] font-semibold text-zinc-800 bg-zinc-100/90 p-2 rounded border border-zinc-300">
            <div className="flex justify-between">
              <span className="text-zinc-600">Latency:</span>
              <span className="font-bold text-emerald-800">42ms</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">Queue:</span>
              <span>SQS Decoupled</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-600">Alerts:</span>
              <span>SES Instant</span>
            </div>
          </div>
        </div>
      ),
    },
  ];

  const featureBentoItems: MagicBentoItem[] = [
    {
      title: 'Anti-SSRF Security Shield',
      description:
        'Every hostname is pre-resolved in Node.js. Private RFC 1918 subnets, loopback (127.0.0.1), and AWS IMDS are rejected with zero leakage.',
      label: 'SECURITY',
      className: 'font-satoshi min-h-[260px]',
      colSpan: 1,
      rowSpan: 1,
      children: (
        <div className="mt-4 flex flex-col gap-2.5">
          <div className="p-2.5 w-fit rounded-xl bg-cyan-950/50 border border-cyan-500/40 text-cyan-400">
            <HugeiconsIcon icon={Shield01Icon} size={22} />
          </div>
          <div className="text-xs font-satoshi font-semibold text-zinc-300 space-y-1">
            <div className="text-cyan-300 font-bold">IMDSv2 Block: Enforced</div>
            <div>DNS Rebinding Guard: Active</div>
          </div>
        </div>
      ),
    },
    {
      title: 'Sub-Minute EventBridge Cron',
      description:
        'Powered by AWS EventBridge Scheduler with strict 1-minute execution windows and DLQ routing, free from fragile OS cron daemons.',
      label: 'PRECISION',
      className: 'font-satoshi min-h-[260px]',
      colSpan: 1,
      rowSpan: 1,
      children: (
        <div className="mt-4 flex flex-col gap-2.5">
          <div className="p-2.5 w-fit rounded-xl bg-purple-950/50 border border-purple-500/40 text-purple-400">
            <HugeiconsIcon icon={Clock01Icon} size={22} />
          </div>
          <div className="text-xs font-satoshi font-semibold text-zinc-300 space-y-1">
            <div className="text-purple-300 font-bold">Cadence: 1 Min Window</div>
            <div>Compute: Graviton ARM64</div>
          </div>
        </div>
      ),
    },
    {
      title: 'Zero False-Positive Outages',
      description:
        'Alerts only fire on legitimate state transitions backed by decoupled SQS queues and SES templated delivery. No noise or false alarms.',
      label: 'RELIABILITY',
      className: 'font-satoshi min-h-[260px]',
      colSpan: 1,
      rowSpan: 1,
      children: (
        <div className="mt-4 flex flex-col gap-2.5">
          <div className="p-2.5 w-fit rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-emerald-400">
            <HugeiconsIcon icon={ZapIcon} size={22} />
          </div>
          <div className="text-xs font-satoshi font-semibold text-zinc-300 space-y-1">
            <div className="text-emerald-300 font-bold">Filter: Transitions Only</div>
            <div>Alerts: SQS + SES Instant</div>
          </div>
        </div>
      ),
    },
  ];

  return (
    <section id="product" className="w-full py-24 sm:py-32 px-4 relative overflow-hidden flex flex-col items-center">
      {/* Ambient Iridescent Particles Background */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden opacity-60">
        <Particles
          particleColors={['#7c3aed', '#a855f7', '#06b6d4', '#c084fc', '#ffffff']}
          particleCount={650}
          particleSpread={12}
          speed={0.18}
          particleBaseSize={95}
          sizeRandomness={1.2}
          cameraDistance={25}
          glow={0.8}
          twinkle={0.6}
          moveParticlesOnHover={false}
          alphaParticles
          disableRotation
        />
      </div>

      <div className="relative z-10 w-full max-w-6xl mx-auto flex flex-col items-center">
        {/* Section Header matching Sandbox Scale & Typography */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <h2 className="font-satoshi text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-bold tracking-tight text-white leading-[1.08] text-center">
            Built for Uptime.
          </h2>
          <p className="mt-6 text-zinc-200/90 font-medium text-base sm:text-lg md:text-xl font-sans max-w-xl mx-auto leading-relaxed text-center">
            Keep tabs on every website and API from one dashboard—track response times, stay protected, and get alerted only when it actually matters.
          </p>
        </div>

        {/* Solid Black Showcase Container */}
        <div className="w-full flex flex-col items-center justify-center my-14 py-10 px-4 rounded-3xl border border-white/10 bg-black relative overflow-hidden shadow-2xl shadow-black">
          <div className="mb-6 flex items-center justify-center">
            <span className="font-satoshi text-2xl font-bold text-white tracking-tight">
              vera<span className="text-white font-mono text-base ml-1.5">// console</span>
            </span>
          </div>

          <div className="w-full flex justify-center items-center min-h-[360px]">
            <Folder
              label="Monitors"
              items={monitorFolderItems}
              mode="flap"
              variant="solid"
              layout="spread"
              color="#7c3aed"
              paperColor="#ffffff"
              tabPosition="right"
              openOn="click"
              size={1.3}
              frost={0.25}
              tilt={0.5}
              speed={1}
              bounce={0.4}
              peek
              intro
              draggable
              zoomOnClick
              theme="dark"
            />
          </div>
        </div>

        {/* MagicBento Grid with Solid Black Cards and Heavy Typography */}
        <div className="w-full mt-10">
          <MagicBento
            className="font-satoshi"
            items={featureBentoItems}
            columns={3}
            rowHeight={250}
            gap={16}
            radius={20}
            enableBorderGlow
            enableSpotlight
            spotlightRadius={280}
            clickEffect
            enableStars={false}
            enableTilt={false}
            enableMagnetism={false}
            textAutoHide={false}
            autoRows
            intro
            style={{
              '--mb-surface': '#000000',
              '--mb-tile': '#050505',
              '--mb-edge': 'rgba(255, 255, 255, 0.12)',
              '--mb-ink': '#ffffff',
              '--mb-muted': '#d4d4d8',
            } as React.CSSProperties}
          />
        </div>
      </div>
    </section>
  );
}
