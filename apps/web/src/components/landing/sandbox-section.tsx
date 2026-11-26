'use client';

import React from 'react';
import RotatingText from '@/components/RotatingText';
import PlasmaWave from '@/components/PlasmaWave';
import { PingSimulator } from './ping-simulator';
import { motion } from 'motion/react';

export function SandboxSection() {
  return (
    <section id="sandbox" className="min-h-screen py-36 sm:py-48 px-4 flex flex-col justify-center items-center relative overflow-hidden bg-[#090714]">
      {/* Ambient Iridescent PlasmaWave Background */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden opacity-20">
        <PlasmaWave
          colors={["#A855F7", "#06B6D4"]}
          speed={0.8}
          bend1={1}
          bend2={0.5}
          thickness={0.3}
          glow={1}
          core={0.6}
          mouseInteraction={false}
          speed1={0.05}
          speed2={0.05}
          dir2={1}
          focalLength={1.25}
          rotationDeg={0}
          brightness={0.9}
          grain={0.03}
          fade={0}
          opacity={0.2}
          quality={1}
          intro
          lightMode={false}
        />
      </div>

      {/* Scroll-driven entrance animation container */}
      <motion.div
        initial={{ opacity: 0, y: 60, scale: 0.98 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-5xl mx-auto flex flex-col items-center relative z-10"
      >
        {/* Section Title with React Bits RotatingText */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <h2 className="font-satoshi text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-bold tracking-tight text-white flex flex-wrap items-center justify-center gap-x-3 gap-y-2 leading-[1.08]">
            <span>Test</span>
            <RotatingText
              texts={['Latency', 'Endpoints', 'Uptime', 'Security']}
              effect="slide"
              direction="up"
              highlight
              highlightColor="#7c3aed"
              staggerFrom="last"
              staggerDuration={0.035}
              splitLevelClassName="overflow-hidden pb-1 sm:pb-2"
              elementLevelClassName="font-bold text-white"
              mainClassName="px-3 sm:px-5 py-1 sm:py-2 rounded-2xl inline-flex text-white font-bold shadow-xl shadow-purple-600/30 border border-purple-400/30"
              rotationInterval={4200}
              splitBy="characters"
              blur={0}
              auto
              loop
              pauseOnHover={false}
            />
          </h2>
          <p className="mt-6 text-zinc-200/90 font-medium text-base sm:text-lg md:text-xl font-sans max-w-xl mx-auto leading-relaxed">
            Verify live uptime telemetry, SSL handshake metrics, and Anti-SSRF threat mitigation.
          </p>
        </div>

        {/* Live Interactive Ping Sandbox with MagicBento */}
        <div className="w-full">
          <PingSimulator />
        </div>
      </motion.div>
    </section>
  );
}
