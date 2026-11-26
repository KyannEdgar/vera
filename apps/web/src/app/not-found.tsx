'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Prism from '@/components/Prism';
import FallingText from '@/components/FallingText';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  const router = useRouter();

  const handleGoBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/');
    }
  };
  return (
    <main className="min-h-screen w-full relative bg-[#090714] text-white overflow-hidden flex flex-col justify-between p-6 sm:p-12 select-none">
      {/* 1. Fullscreen Interactive Iridescent Prism Background */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-auto">
        <Prism
          animationType="rotate"
          timeScale={0.5}
          height={3.5}
          baseWidth={5.5}
          scale={3.6}
          hueShift={0}
          colorFrequency={1.4}
          glow={0.9}
          colors={['#a855f7', '#06b6d4', '#fbcfe8', '#3b82f6']}
          saturation={1.3}
          noise={0}
          interactive
          hoverStrength={2}
          inertia={0.05}
          intro
          resolution={0.5}
          lightMode={false}
        />
      </div>

      {/* 2. Top Header Brand */}
      <div className="relative z-10 w-full flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group">
          <span className="font-satoshi text-2xl font-bold tracking-tight text-white transition-opacity group-hover:opacity-80">
            vera
          </span>
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-400" />
          </span>
        </Link>
      </div>

      {/* 3. Center Content: Massive Headline & Physics FallingText */}
      <div className="relative z-10 max-w-5xl mx-auto my-auto w-full flex flex-col items-center text-center py-8">
        {/* Landing-Scale Satoshi Headline */}
        <h1 className="font-satoshi text-6xl sm:text-8xl md:text-9xl font-bold tracking-tighter text-white leading-none mb-6 drop-shadow-2xl">
          404 Not Found
        </h1>

        {/* Physics FallingText Container */}
        <div className="w-full h-[320px] sm:h-[360px] relative overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing">
          <FallingText
            text="Some endpoints are built to last. This 404 route falls apart on contact."
            highlightWords={['404', 'route', 'falls', 'apart']}
            trigger="hover"
            fontSize="1.75rem"
            gravity={1}
            restoreDelay={2.5}
            variant="text"
            split="words"
            order="random"
            bounciness={0.25}
            scatter={0.5}
            stagger={0.03}
            cursorPush={0.5}
            mouseConstraintStiffness={0.2}
            accentColor="#a855f7"
            draggable
            wireframes={false}
          />
        </div>

        {/* Enterprise GO BACK Button */}
        <div className="mt-8 flex flex-col sm:flex-row items-center gap-4">
          <button
            type="button"
            onClick={handleGoBack}
            className="flex items-center gap-2.5 px-6 py-3.5 rounded-xl font-mono text-xs sm:text-sm font-bold tracking-wider text-zinc-950 bg-white hover:bg-zinc-100 shadow-xl shadow-white/10 hover:shadow-white/20 active:scale-95 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
            <span>GO BACK</span>
          </button>
        </div>
      </div>
    </main>
  );
}
