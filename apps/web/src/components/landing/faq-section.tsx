'use client';

import React, { useState } from 'react';
import BorderGlow from '@/components/BorderGlow';
import DecryptedText from '@/components/DecryptedText';
import { ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: 'What is vera?',
      a: 'Vera is a 24/7 website and API uptime monitoring platform that watches your online services and alerts you the moment something goes down or slows down. Built to catch outages before your customers do, Vera eliminates false-alarm alert fatigue, keeps your endpoints secure, and gives you clear performance insights in one clean dashboard.',
    },
    {
      q: 'How does the 5-monitor Free Tier work?',
      a: 'Every account starts with up to 5 active monitors free forever—no credit card required. You can monitor your websites, landing pages, or APIs around the clock, view response speed and uptime history, and receive instant email alerts whenever an outage happens. Upgrading later unlocks faster check intervals and higher limits as your business grows.',
    },
    {
      q: 'How does Vera eliminate false-positive alerts?',
      a: 'Unlike basic uptime checkers that blast emails over a single slow network packet, Vera verifies real status changes (UP ↔ DOWN) across consecutive failed checks before alerting you—preventing noisy alarm fatigue from temporary internet blips.',
    },
    {
      q: 'What is Anti-SSRF protection and why is it essential?',
      a: 'Server-Side Request Forgery occurs when an attacker tries to use an uptime checker to reach private internal resources. Vera resolves every target address upfront and automatically blocks private networks, loopbacks, and internal cloud metadata endpoints before making any outbound connection.',
    },
    {
      q: 'Where are the probe health workers hosted?',
      a: 'All health checks run from our Singapore monitoring region (ap-southeast-1), providing fast response times across APAC and consistent global performance telemetry.',
    },
  ];

  return (
    <section id="faq" className="py-28 sm:py-36 px-4 max-w-4xl mx-auto relative overflow-hidden">
      {/* Section Header with Scroll-Triggered Animation */}
      <div className="text-center max-w-3xl mx-auto mb-16 px-4">
        <h2 className="font-satoshi text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-bold tracking-tight text-white leading-[1.08] text-center">
          <DecryptedText
            text="Answers for Engineers."
            animateOn="view"
            revealDirection="start"
            speed={40}
            maxIterations={10}
            className="text-white"
            encryptedClassName="text-purple-400"
          />
        </h2>
        <p className="mt-6 text-zinc-200/90 font-medium text-base sm:text-lg md:text-xl font-sans max-w-xl mx-auto leading-relaxed text-center">
          Everything you need to know about how Vera keeps your websites, APIs, and teams protected.
        </p>
      </div>

      {/* Accordion List with Persistent BorderGlow and Slow Fluid Animations */}
      <div className="space-y-4">
        {faqs.map((faq, idx) => {
          const isOpen = openIndex === idx;

          return (
            <div
              key={idx}
              className={`rounded-2xl transition-all duration-700 ease-out ${
                isOpen
                  ? 'shadow-xl shadow-purple-900/25 ring-1 ring-purple-500/40'
                  : 'hover:border-white/20'
              }`}
            >
              <BorderGlow
                edgeSensitivity={isOpen ? 15 : 35}
                glowColor="40 80 80"
                backgroundColor="#0d0b14"
                borderRadius={16}
                glowRadius={35}
                glowIntensity={isOpen ? 1.2 : 0.6}
                coneSpread={isOpen ? 45 : 25}
                animated={false}
                colors={['#c084fc', '#f472b6', '#38bdf8']}
                className="w-full transition-all duration-700"
              >
                <div className="w-full">
                  <button
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between p-6 text-left transition-colors duration-500 hover:bg-white/[0.02]"
                  >
                    <span className="font-satoshi font-bold text-base sm:text-lg text-white pr-4">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-zinc-400 transition-transform duration-700 ease-in-out shrink-0 ${
                        isOpen ? 'rotate-180 text-purple-400' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{
                          height: { duration: 0.8, ease: [0.16, 1, 0.3, 1] },
                          opacity: { duration: 0.6, ease: [0.16, 1, 0.3, 1] },
                        }}
                        className="overflow-hidden"
                      >
                        <div className="px-6 pb-6 pt-1 text-sm sm:text-base font-medium text-zinc-300 font-sans leading-relaxed border-t border-white/5">
                          {faq.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </BorderGlow>
            </div>
          );
        })}
      </div>
    </section>
  );
}
