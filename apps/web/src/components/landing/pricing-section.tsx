'use client';

import React from 'react';
import ReflectiveCard from '@/components/ReflectiveCard';
import MagicRings from '@/components/MagicRings';
import DecryptedText from '@/components/DecryptedText';
import { Check, ArrowRight, ShieldCheck, Zap } from 'lucide-react';
import { scrollToSection } from '@/lib/scroll';
import { startGoogleSignIn } from '@/lib/auth';

export function PricingSection() {

  return (
    <section id="pricing" className="py-28 sm:py-36 px-4 w-full relative overflow-hidden">
      {/* Ambient Iridescent MagicRings Background */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden flex items-center justify-center opacity-25">
        <MagicRings
          color="#A855F7"
          colorTwo="#6366F1"
          motion="pulse"
          ringCount={6}
          speed={1}
          lineThickness={2}
          glow={1}
          hoverScale={1.2}
          clickBurst
          baseRadius={0.35}
          radiusStep={0.1}
          expansion={0.1}
          taper={1.5}
          rotation={0}
          spin={0}
          tilt={0}
          dispersion={0}
          grain={0}
          opacity={0.25}
          followMouse={false}
          mouseInfluence={0.2}
          hoverIntensity={1}
          parallax={0.05}
          intro
        />
      </div>

      {/* Main Content Layer */}
      <div className="relative z-10 max-w-5xl mx-auto">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 px-4">
          <h2 className="font-satoshi text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-bold tracking-tight text-white leading-[1.08] text-center">
            <DecryptedText
              text="Start Free. Scale Globally."
              animateOn="view"
              revealDirection="start"
              speed={40}
              maxIterations={10}
              className="text-white"
              encryptedClassName="text-purple-400"
            />
          </h2>
          <p className="mt-6 text-zinc-200/90 font-medium text-base sm:text-lg md:text-xl font-sans max-w-xl mx-auto leading-relaxed text-center">
            Generous free tier with real production telemetry. Dual 3D metallic reflective cards.
          </p>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
          {/* Card 1: Active Community Free Tier */}
          <div className="flex flex-col justify-center items-center w-full">
            <ReflectiveCard
              theme="dark"
              metalness={0.88}
              roughness={0.25}
              glare={0.65}
              warp={0.45}
              shine={1.25}
              enableTilt={true}
              tiltStrength={12}
              width="100%"
              height={580}
              radius={24}
              tint="#7c3aed"
              statusColor="#7c3aed"
              style={{
                '--rc-base': '#160d2e',
                '--rc-rim': 'rgba(124, 58, 237, 0.45)',
                '--rc-shadow': '0 22px 44px -20px rgba(0, 0, 0, 0.8), 0 0 28px -4px rgba(124, 58, 237, 0.35)',
              } as React.CSSProperties}
              className="w-full"
            >
              <div className="flex flex-col justify-between h-full p-2 select-none">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/35 text-purple-300 font-mono text-xs font-bold">
                      ACTIVE FREE TIER
                    </span>
                    <span className="text-xs font-mono font-bold text-zinc-300 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                      ap-southeast-1
                    </span>
                  </div>

                  <h3 className="font-satoshi text-2xl font-bold text-white mt-4">
                    Community Free
                  </h3>
                  <p className="text-zinc-300 font-medium text-xs mt-1.5 font-sans">
                    Zero cost forever. Ideal for critical personal services and indie hackers.
                  </p>

                  <div className="mt-5 flex items-baseline gap-2">
                    <span className="font-satoshi text-4xl font-extrabold text-white">
                      $0
                    </span>
                    <span className="text-zinc-400 text-xs font-mono font-semibold">/ free forever</span>
                  </div>

                  <ul className="mt-6 space-y-3.5 text-xs sm:text-sm text-zinc-200 font-sans font-medium">
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-purple-400 shrink-0 stroke-[2.5]" />
                      <span><strong className="text-white font-bold">Up to 5</strong> Active URL / API Monitors</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-purple-400 shrink-0 stroke-[2.5]" />
                      <span><strong className="text-white font-bold">30-Minute</strong> Scheduled Probes &amp; <strong className="text-white font-bold">5/day</strong> Manual Probes</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-purple-400 shrink-0 stroke-[2.5]" />
                      <span>Per-Monitor Email Alerts &amp; Failure Thresholds</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-purple-400 shrink-0 stroke-[2.5]" />
                      <span>Singapore Edge Proximity (<strong className="text-white font-bold">&lt;50ms</strong> latency)</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-purple-400 shrink-0 stroke-[2.5]" />
                      <span>Anti-SSRF Security Shield (IMDS &amp; Private IP protection)</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-purple-400 shrink-0 stroke-[2.5]" />
                      <span>30-Day Check History Logs &amp; Latency Analytics</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-6 pt-5 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => void startGoogleSignIn()}
                    data-swarm-target="true"
                    className="w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl text-xs font-bold tracking-wider font-mono text-zinc-950 bg-white hover:bg-zinc-100 shadow-xl shadow-white/10 hover:shadow-white/20 active:scale-95 transition-all cursor-pointer"
                  >
                    <span>GET STARTED FREE (GOOGLE SIGN-IN)</span>
                    <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                </div>
              </div>
            </ReflectiveCard>
          </div>

          {/* Card 2: Upcoming Enterprise Tier */}
          <div className="flex flex-col justify-center items-center w-full">
            <ReflectiveCard
              theme="dark"
              metalness={0.92}
              roughness={0.22}
              glare={0.7}
              warp={0.5}
              shine={1.4}
              enableTilt={true}
              tiltStrength={14}
              width="100%"
              height={580}
              radius={24}
              tint="#7c3aed"
              statusColor="#7c3aed"
              style={{
                '--rc-base': '#160d2e',
                '--rc-rim': 'rgba(124, 58, 237, 0.45)',
                '--rc-shadow': '0 22px 44px -20px rgba(0, 0, 0, 0.8), 0 0 28px -4px rgba(124, 58, 237, 0.35)',
              } as React.CSSProperties}
              className="w-full"
            >
              <div className="flex flex-col justify-between h-full p-2 select-none">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/35 text-purple-300 font-mono text-xs font-bold">
                      COMING SOON
                    </span>
                    <span className="text-xs font-mono font-bold text-zinc-300 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-purple-400" />
                      Pro &amp; Team Tiers
                    </span>
                  </div>

                  <h3 className="font-satoshi text-2xl font-bold text-white mt-4">
                    Pro &amp; Teams
                  </h3>
                  <p className="text-zinc-300 font-medium text-xs mt-1.5 font-sans">
                    1-minute high-frequency probing, multi-recipient alerts, and shared team workspaces.
                  </p>

                  <div className="mt-5 flex items-baseline gap-2">
                    <span className="font-satoshi text-4xl font-extrabold text-white">
                      Coming Soon
                    </span>
                    <span className="text-zinc-400 text-xs font-mono font-semibold">/ early access</span>
                  </div>

                  <ul className="mt-6 space-y-3.5 text-xs sm:text-sm text-zinc-200 font-sans font-medium">
                    <li className="flex items-center gap-2.5">
                      <Zap className="w-4 h-4 text-purple-400 shrink-0 stroke-[2.5]" />
                      <span><strong className="text-white font-bold">25 – 100</strong> Active Monitors (Pro &amp; Team)</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Zap className="w-4 h-4 text-purple-400 shrink-0 stroke-[2.5]" />
                      <span><strong className="text-white font-bold">1-Minute</strong> EventBridge Intervals &amp; <strong className="text-white font-bold">100–500/day</strong> Manual Probes</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Zap className="w-4 h-4 text-purple-400 shrink-0 stroke-[2.5]" />
                      <span>Multi-Recipient Alerts (up to 15 emails) &amp; Webhooks</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Zap className="w-4 h-4 text-purple-400 shrink-0 stroke-[2.5]" />
                      <span>Shared Team Workspaces (<strong className="text-white font-bold">OWNER / ADMIN / MEMBER</strong>)</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Zap className="w-4 h-4 text-purple-400 shrink-0 stroke-[2.5]" />
                      <span>Custom Certificate Expiry &amp; TLS Degradation Alarms</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0 stroke-[2.5]" />
                      <span>Billing &amp; Instant Upgrade Provisioning via Stripe</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-6 pt-5 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => scrollToSection('contact')}
                    data-swarm-target="true"
                    className="w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl text-xs font-bold tracking-wider font-mono text-white bg-white/10 hover:bg-white/15 border border-white/15 active:scale-95 transition-all shadow-md cursor-pointer"
                  >
                    <span>JOIN PRIVATE PREVIEW WAITLIST</span>
                    <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                </div>
              </div>
            </ReflectiveCard>
          </div>
        </div>
      </div>
    </section>
  );
}
