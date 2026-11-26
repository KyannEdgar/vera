'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { scrollToSection } from '@/lib/scroll';

export function Footer() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail('');
    }
  };

  return (
    <footer className="w-full bg-[#090714] border-t border-white/10 pt-20 pb-12 px-6 sm:px-12 lg:px-16 text-zinc-100 relative z-10 overflow-hidden">
      <div className="max-w-7xl mx-auto flex flex-col">
        {/* 1. Giant Statement Headline */}
        <div className="mb-14 sm:mb-18">
          <h2 className="font-satoshi text-5xl sm:text-7xl md:text-8xl lg:text-9xl font-bold tracking-tight text-white leading-[1.02] max-w-5xl">
            Serverless telemetry.
            <br />
            One probe at a time.
          </h2>
        </div>

        {/* 2. Middle Grid: Email Subscription & 4-Column Directory */}
        <div className="border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/10 pt-12 pb-12 items-start">
          {/* Left Column: Pill Newsletter Input */}
          <div id="contact" className="lg:col-span-5 flex flex-col items-start pr-0 lg:pr-12 pb-10 lg:pb-0 scroll-mt-24">
            <h3 className="font-satoshi text-lg sm:text-xl font-bold text-white mb-4">
              Stay updated on protocol developments.
            </h3>
            
            {subscribed ? (
              <div className="flex items-center gap-2 p-3 rounded-full bg-emerald-950/40 border border-emerald-500/30 text-emerald-400 text-xs font-mono font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                <span>Subscribed! You will receive major release updates.</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="w-full max-w-md relative flex items-center">
                <div className="w-full flex items-center bg-[#0d0a17] border border-white/15 focus-within:border-white/40 rounded-full p-1.5 transition-all shadow-inner">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className="w-full bg-transparent px-4 py-2 text-xs sm:text-sm text-white placeholder:text-zinc-500 outline-none font-sans"
                  />
                  <button
                    type="submit"
                    aria-label="Submit email"
                    className="h-10 w-10 rounded-full bg-white text-zinc-950 flex items-center justify-center shrink-0 hover:bg-zinc-200 transition-all active:scale-95 cursor-pointer shadow-md"
                  >
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </div>
              </form>
            )}

            <p className="mt-3 text-xs text-zinc-500 font-sans leading-relaxed max-w-sm">
              By completing this form you are signing up to receive our emails and can unsubscribe at any time.
            </p>
          </div>

          {/* Right Columns: 4-Column Directory */}
          <div className="lg:col-span-7 pl-0 lg:pl-12 pt-10 lg:pt-0 grid grid-cols-2 sm:grid-cols-4 gap-8">
            {/* Column 1: Support */}
            <div className="flex flex-col space-y-3.5">
              <span className="font-satoshi text-sm sm:text-base font-medium text-white">
                Support
              </span>
              <ul className="space-y-3 text-xs sm:text-sm font-normal text-zinc-400">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('sandbox')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Documentation
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('architecture')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Developers
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('product')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Sandbox Probe
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('pricing')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    Status Page
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 2: Ecosystem */}
            <div className="flex flex-col space-y-3.5">
              <span className="font-satoshi text-sm sm:text-base font-medium text-white">
                Ecosystem
              </span>
              <ul className="space-y-3 text-xs sm:text-sm font-normal text-zinc-400">
                <li><span className="text-zinc-300">Whitepaper</span></li>
                <li><span className="text-zinc-300">Roadmap</span></li>
                <li><span className="text-zinc-300">Tokenomics</span></li>
                <li><span className="text-zinc-300">Community</span></li>
              </ul>
            </div>

            {/* Column 3: Developers */}
            <div className="flex flex-col space-y-3.5">
              <span className="font-satoshi text-sm sm:text-base font-medium text-white">
                Developers
              </span>
              <ul className="space-y-3 text-xs sm:text-sm font-normal text-zinc-400">
                <li><span className="text-zinc-300">API access</span></li>
                <li><span className="text-zinc-300">SDK</span></li>
                <li><a href="https://github.com" target="_blank" rel="noreferrer" className="hover:text-white transition-colors">GitHub Repo</a></li>
                <li><span className="text-zinc-300">Webhooks</span></li>
              </ul>
            </div>

            {/* Column 4: Resources */}
            <div className="flex flex-col space-y-3.5">
              <span className="font-satoshi text-sm sm:text-base font-medium text-white">
                Resources
              </span>
              <ul className="space-y-3 text-xs sm:text-sm font-normal text-zinc-400">
                <li><span className="text-zinc-300">Security audit</span></li>
                <li><span className="text-zinc-300">Terms of service</span></li>
                <li><span className="text-zinc-300">Bug bounty</span></li>
                <li><span className="text-zinc-300">Privacy policy</span></li>
              </ul>
            </div>
          </div>
        </div>

        {/* 3. Iridescent Brand Divider Line */}
        <div className="w-full h-[2px] bg-[#7536DF] shadow-[0_0_12px_rgba(117,54,223,0.5)]" />

        {/* 4. Massive Brand Wordmark */}
        <div className="pt-8 sm:pt-10 flex flex-col items-start select-none">
          <Link href="/" className="inline-flex items-center group">
            <span className="font-satoshi text-7xl sm:text-9xl md:text-[140px] lg:text-[180px] font-bold tracking-tighter text-white leading-none transition-opacity group-hover:opacity-90">
              vera
            </span>
          </Link>
        </div>

        {/* 5. Bottom Legal Row */}
        <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between text-xs sm:text-sm font-sans text-zinc-500 gap-4">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span>© {new Date().getFullYear()} Vera Telemetry</span>
            <span>•</span>
            <span>Privacy policy</span>
            <span>•</span>
            <span>Terms of service</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
