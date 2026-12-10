'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import Grainient from '@/components/Grainient';
import SwarmCursor from '@/components/SwarmCursor';
import DecryptedText from '@/components/DecryptedText';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { scrollToSection } from '@/lib/scroll';
import { fetchAuthSession, startGoogleSignIn } from '@/lib/auth';
import { useIsTouchOrMobile } from '@/lib/use-is-touch-or-mobile';

export function HeroSection() {
  const router = useRouter();
  const isTouchOrMobile = useIsTouchOrMobile();

  const handleDashboardClick = async () => {
    const session = await fetchAuthSession();
    if (session.authenticated) {
      router.push('/dashboard');
      return;
    }
    void startGoogleSignIn();
  };

  const heroContent = (
    <div className="w-full max-w-6xl mx-auto px-6 sm:px-12 flex flex-col items-start text-left relative z-20">
            {/* Satoshi 700 Headline with Entrance Animation and Scramble on Hover matching text color */}
            <motion.h1
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="font-satoshi text-5xl sm:text-7xl md:text-8xl font-bold tracking-tight text-white leading-[1.04] max-w-3xl drop-shadow-md cursor-default"
            >
              <DecryptedText
                text="Zero-downtime telemetry"
                animateOn="inViewHover"
                effect="scramble"
                sequential
                revealDirection="start"
                speed={50}
                maxIterations={10}
                hoverRadius={120}
                scrambleColor="#ffffff"
                loop={false}
                loopDelay={2000}
                useOriginalCharsOnly={false}
                characters="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!@#$%^&*()_+"
                className="revealed text-white"
                encryptedClassName="encrypted text-white"
                clickMode="once"
              />
              <br />
              <DecryptedText
                text="that flows with you."
                animateOn="inViewHover"
                effect="scramble"
                sequential
                revealDirection="start"
                speed={50}
                maxIterations={10}
                hoverRadius={120}
                scrambleColor="#ffffff"
                loop={false}
                loopDelay={2000}
                useOriginalCharsOnly={false}
                characters="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!@#$%^&*()_+"
                className="revealed text-white"
                encryptedClassName="encrypted text-white"
                clickMode="once"
              />
            </motion.h1>

            {/* Clean Subtitle with Entrance Animation */}
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="mt-7 text-base sm:text-lg md:text-xl text-zinc-300 max-w-xl font-sans leading-relaxed"
            >
              Monitor your websites and APIs 24/7, spot slowdowns early, and get
              instant outage alerts before your customers ever notice.
            </motion.p>

            {/* Clean Action Buttons with Entrance Animation */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="mt-10 flex flex-wrap items-center gap-4"
            >
              {/* Primary "Dashboard" Button with Clean Solid White Design */}
              <button
                type="button"
                onClick={handleDashboardClick}
                data-swarm-target="true"
                className="flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold tracking-wide text-zinc-950 bg-white hover:bg-zinc-100 rounded-xl shadow-xl shadow-white/10 hover:shadow-white/20 transition-all hover:scale-[1.02] active:scale-95 cursor-pointer"
              >
                <span>Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Secondary "Test Probe" Button */}
              <button
                type="button"
                onClick={() => scrollToSection('sandbox')}
                data-swarm-target="true"
                className="flex items-center gap-2 px-6 py-3.5 text-sm font-medium tracking-wide text-zinc-200 hover:text-white bg-white/10 hover:bg-white/15 border border-white/15 backdrop-blur-md rounded-xl transition-all hover:border-white/30 cursor-pointer"
              >
                <span>Test Probe</span>
              </button>
            </motion.div>
    </div>
  );

  return (
    <section className="relative min-h-screen w-full flex items-center overflow-hidden isolate bg-[#090714]">
      {/* Official React Bits Grainient Background with Iridescent Palette */}
      <div
        className="absolute inset-0 w-full h-full z-0 overflow-hidden"
        style={{ width: '100%', height: '100%', position: 'absolute', inset: 0 }}
      >
        <Grainient
          colors={['#090714', '#170f2f', '#361b58', '#6d28d9', '#a855f7', '#06b6d4', '#fbcfe8']}
          angle={55}
          flow={0.8}
          silk={0.35}
          grainAmount={0.08}
          type="linear"
          bands={1}
          softness={1}
          scale={1}
          speed={1}
          grainSize={1.2}
          grainAnimated
          contrast={1}
          saturation={1}
          variation={0}
          interactive
          stir={1}
          clickSwirl
          intro
          lightMode={false}
          style={{ width: '100%', height: '100%' }}
        />
      </div>

      {/* SwarmCursor runs only on hover-capable desktop viewports */}
      <div className="relative z-10 w-full h-full min-h-screen flex flex-col justify-center">
        {isTouchOrMobile ? (
          <div className="w-full h-full min-h-screen flex flex-col justify-center pt-32 pb-24">
            {heroContent}
          </div>
        ) : (
          <SwarmCursor
            count={600}
            size={2.2}
            spread={90}
            swirl={0.4}
            clickEffect="burst"
            color="#38bdf8"
            accentColor="#e879f9"
            hideCursor={false}
            targets="a, button, [data-swarm-target]"
            className="w-full h-full min-h-screen flex flex-col justify-center pt-32 pb-24"
          >
            {heroContent}
          </SwarmCursor>
        )}
      </div>
    </section>
  );
}
