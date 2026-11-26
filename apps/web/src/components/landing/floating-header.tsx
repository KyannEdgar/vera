'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { consumeInitialHash, scrollToSection } from '@/lib/scroll';
import { startGoogleSignIn } from '@/lib/auth';

const NAV_ITEMS = [
  { id: 'sandbox', label: 'Sandbox' },
  { id: 'product', label: 'Product' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'faq', label: 'FAQ' },
] as const;

export function FloatingHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    consumeInitialHash();
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header className="fixed top-0 left-0 right-0 z-[100] flex justify-center px-4 pt-4 sm:pt-6 transition-all duration-300 pointer-events-none">
      <nav
        className={`flex items-center justify-between w-full max-w-6xl px-6 py-4 rounded-2xl transition-all duration-300 pointer-events-auto ${
          scrolled
            ? 'bg-zinc-950/85 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/80'
            : 'bg-transparent border border-transparent'
        }`}
      >
        {/* Brand Logo with Satoshi 700 */}
        <Link href="/" data-swarm-target="true" className="flex items-center gap-2 group">
          <span className="font-satoshi text-2xl font-bold tracking-tight text-white transition-opacity group-hover:opacity-80">
            vera
          </span>
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-400" />
          </span>
        </Link>

        {/* Navigation Anchors: Sandbox first, then Product */}
        <div className="hidden md:flex items-center gap-9 text-[15px] sm:text-base font-semibold text-zinc-200/90 font-sans">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              data-swarm-target="true"
              className="hover:text-white transition-colors tracking-wide cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Clean White CTA Button with Swarm Target */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void startGoogleSignIn()}
            data-swarm-target="true"
            className="flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold tracking-wide text-zinc-950 bg-white hover:bg-zinc-100 rounded-xl transition-all shadow-md shadow-white/10 hover:shadow-white/20 active:scale-95 cursor-pointer"
          >
            <span>Get started</span>
          </button>
        </div>
      </nav>
    </header>
  );
}
