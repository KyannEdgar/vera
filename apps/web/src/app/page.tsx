import { DotCursor } from '@/components/landing/dot-cursor';
import { FloatingHeader } from '@/components/landing/floating-header';
import { HeroSection } from '@/components/landing/hero-section';
import TextLoop from '@/components/react-bits/text/TextLoop';
import { SandboxSection } from '@/components/landing/sandbox-section';
import { AppShowcase } from '@/components/landing/app-showcase';
import { ArchitectureFlow } from '@/components/landing/architecture-flow';
import { PricingSection } from '@/components/landing/pricing-section';
import { FaqSection } from '@/components/landing/faq-section';
import { Footer } from '@/components/landing/footer';

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-[#090714] text-zinc-100 relative select-none selection:bg-transparent selection:text-inherit cursor-none [&_*]:cursor-none">
      {/* 0. Global Dot Cursor visible across all sections */}
      <DotCursor />

      {/* 1. Floating Header (Top-level, z-[100], always on top) */}
      <FloatingHeader />

      {/* 2. Hero Section */}
      <HeroSection />

      {/* Divider Ribbon strictly separating Hero and Sandbox */}
      <div className="h-14 sm:h-16 w-full border-y border-white/10 bg-[#0e0a1f] flex items-center overflow-hidden relative z-20">
        <TextLoop
          text="SUB-SECOND EDGE TELEMETRY ✦ 1-MINUTE EVENTBRIDGE PROBES ✦ ANTI-SSRF SECURITY SHIELD ✦ ZERO FALSE-POSITIVE FILTERING ✦ MULTI-REGION LATENCY BENCHMARKS ✦ AUTOMATED SES & WEBHOOK ALERTS ✦ SQS-DECOUPLED OUTAGE PIPELINE"
          shape="line"
          speed={26}
          scrollBoost={1.8}
          ribbon={true}
          ribbonColor="#0e0a1f"
          ribbonWidth={56}
          color="#e0e7ff"
          fontSize={16}
          fontWeight={700}
          letterSpacing={2}
        />
      </div>

      {/* 4. Test Probing Section (Full height stage with scroll animation & rotating text) */}
      <SandboxSection />

      {/* 5. Web App Showcase */}
      <AppShowcase />

      {/* 6. Serverless Event-Driven Pipeline */}
      <ArchitectureFlow />

      {/* 7. Free Tier & Enterprise Dual ReflectiveCards */}
      <PricingSection />

      {/* 8. Enterprise FAQ Accordion */}
      <FaqSection />

      {/* 9. Footer with Operational Status */}
      <Footer />
    </main>
  );
}
