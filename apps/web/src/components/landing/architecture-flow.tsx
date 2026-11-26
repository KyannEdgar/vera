'use client';

import React from 'react';
import CircularGallery from '@/components/CircularGallery';
import StrokeText from '@/components/StrokeText';

// Helper to generate crisp, self-contained graphite-grey architecture cards for WebGL textures
function makeArchitectureCardSvg(step: string, title: string, badge: string, desc: string, color: string) {
  const safeDesc = desc.replace(/&/g, '&amp;');
  return `data:image/svg+xml;utf8,${encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="600" height="780" viewBox="0 0 600 780">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e1a27"/>
          <stop offset="100%" stop-color="#111016"/>
        </linearGradient>
      </defs>
      <rect width="600" height="780" rx="36" fill="url(#bg)" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>
      
      <!-- Accent Top Banner -->
      <rect x="48" y="52" width="12" height="12" rx="3" fill="${color}"/>
      <text x="70" y="63" font-family="system-ui, -apple-system, sans-serif" font-weight="700" font-size="16" fill="${color}" letter-spacing="2">STEP ${step} // ${badge}</text>
      
      <!-- Card Title -->
      <text x="48" y="140" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="40" fill="#ffffff" letter-spacing="-0.5">${title}</text>
      
      <!-- Technical Description -->
      <foreignObject x="48" y="180" width="504" height="400">
        <div xmlns="http://www.w3.org/1999/xhtml" style="font-family: system-ui, -apple-system, sans-serif; font-size: 22px; font-weight: 500; color: #d4d4d8; line-height: 1.55;">
          ${safeDesc}
        </div>
      </foreignObject>
      
      <!-- Card Footer Tag -->
      <rect x="48" y="680" width="504" height="1" fill="rgba(255,255,255,0.08)"/>
      <text x="48" y="722" font-family="monospace" font-weight="600" font-size="16" fill="#71717a">VERA TELEMETRY PIPELINE // AWS AP-SOUTHEAST-1</text>
    </svg>
  `)}`;
}

export function ArchitectureFlow() {
  const galleryItems = [
    {
      image: makeArchitectureCardSvg('01', 'EventBridge Scheduler', 'RATE(1 MIN)', 'Schedules automated health probes across all monitored endpoints with strict 1-minute execution windows and DLQ routing.', '#fbbf24'),
      text: '01. EventBridge Scheduler',
      description: '1-min cron execution with zero idle compute costs.',
    },
    {
      image: makeArchitectureCardSvg('02', 'Health Check Worker', 'GRAVITON ARM64', 'Executes pre-resolution anti-SSRF verification (blocking RFC 1918 & IMDS), TLS 1.3 handshakes, and sub-second ping latency metrics.', '#34d399'),
      text: '02. Health Check Worker',
      description: 'Graviton compute with Anti-SSRF threat mitigation.',
    },
    {
      image: makeArchitectureCardSvg('03', 'DynamoDB Single-Table', 'ON-DEMAND PAYG', 'Stores telemetry time-series logs, partition keys for sub-minute state retrieval, and 30-day automatic item TTL expiration.', '#38bdf8'),
      text: '03. DynamoDB Single-Table',
      description: 'Sub-millisecond query latency with automatic TTL.',
    },
    {
      image: makeArchitectureCardSvg('04', 'SQS Decoupled Alerting', 'DLQ PROTECTED', 'Enqueues outage events only when legitimate state transitions (UP ↔ DOWN) occur, preventing false alarm spam from network blips.', '#818cf8'),
      text: '04. SQS Decoupled Alerting',
      description: 'Decoupled state transitions with zero notification loss.',
    },
    {
      image: makeArchitectureCardSvg('05', 'SES Alert Consumer', 'ZERO PACKET LOSS', 'Consumes alert batches asynchronously with partial failure reporting and sends instant email incident notifications.', '#fb7185'),
      text: '05. SES Alert Consumer',
      description: 'Instant delivery via AWS SES templated emails.',
    },
  ];

  return (
    <section id="architecture" className="py-28 sm:py-36 w-full relative overflow-hidden">
      {/* Section Header with Iridescent StrokeText */}
      <div className="text-center max-w-4xl mx-auto mb-16 px-4 flex flex-col items-center">
        <h2 className="font-satoshi text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight text-white leading-tight flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
          <span>Event-Driven</span>
          <span className="inline-block">
            <StrokeText
              text="Reliability."
              strokeColor="#A78BFA"
              strokeStyle="solid"
              strokeWidth={1.4}
              dashLength={10}
              drawDuration={1.6}
              fillDelay={0.2}
              stagger={0.05}
              ease="power2.out"
              trigger="scroll"
              fillMode="wipe"
              wipeFrom="left"
              fontSize={72}
              fontWeight={800}
              letterSpacing={-2}
              marching={false}
              hoverRedraw
              shadow={false}
              fontFamily="inherit"
              reverse={false}
            />
          </span>
        </h2>
        
        <p className="mt-6 text-zinc-200/90 font-medium text-base sm:text-lg md:text-xl font-sans max-w-xl mx-auto leading-relaxed text-center">
          How Vera probes your services and delivers alerts in milliseconds without idle servers or missing an outage.
        </p>
      </div>

      {/* Screen-Covering Circular Gallery Container */}
      <div className="w-full relative overflow-hidden" style={{ height: '720px' }}>
        <CircularGallery
          items={galleryItems}
          bend={3}
          textColor="#ffffff"
          borderRadius={0.06}
          scrollEase={0.05}
          onItemClick={(item: any, index: number) => console.log(item?.text, index)}
          itemSize={1.15}
          itemAspect={0.78}
          gap={0.24}
          wave={1}
          fadeEdges={0.15}
          shadow={0.3}
          scrollSpeed={2}
          autoScroll={0}
          snap
          grayscale={false}
          showTitles={false}
          openOnClick={true}
          intro
        />
      </div>
    </section>
  );
}
