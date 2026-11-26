'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { X } from 'lucide-react';
import GlassSurface from '@/components/GlassSurface';
import SpotlightCard from '@/components/react-bits/cards/SpotlightCard';
import type { SurfaceMode } from './dashboard-context';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

interface ProbeModalShellProps {
  open: boolean;
  onClose: () => void;
  surfaceMode: SurfaceMode;
  title: string;
  subtitle: string;
  titleBadge?: React.ReactNode;
  children: (requestClose: (after?: () => void) => void) => React.ReactNode;
}

/**
 * Shared wide, GSAP-animated SpotlightCard modal shell for Create and Edit Probe dialogs.
 */
export function ProbeModalShell({
  open,
  onClose,
  surfaceMode,
  title,
  subtitle,
  titleBadge,
  children,
}: ProbeModalShellProps) {
  const [closing, setClosing] = useState(false);
  const backdropRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    if (!open) return;
    setClosing(false);
    const backdrop = backdropRef.current;
    const dialog = dialogRef.current;
    if (!backdrop || !dialog) return;

    gsap.killTweensOf([backdrop, dialog]);
    gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power2.out' });
    gsap.fromTo(
      dialog,
      { opacity: 0, scale: 0.95, y: 16 },
      { opacity: 1, scale: 1, y: 0, duration: 0.28, ease: 'power3.out' }
    );
  }, [open]);

  const animateClose = useCallback(
    (after?: () => void) => {
      if (closing) return;
      const backdrop = backdropRef.current;
      const dialog = dialogRef.current;
      if (!backdrop || !dialog) {
        after?.();
        onClose();
        return;
      }
      setClosing(true);
      gsap.killTweensOf([backdrop, dialog]);
      gsap.to(backdrop, { opacity: 0, duration: 0.18, ease: 'power2.in' });
      gsap.to(dialog, {
        opacity: 0,
        scale: 0.96,
        y: 10,
        duration: 0.2,
        ease: 'power2.in',
        onComplete: () => {
          setClosing(false);
          after?.();
          onClose();
        },
      });
    },
    [closing, onClose]
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') animateClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, animateClose]);

  if (!open) return null;

  const isGlass = surfaceMode === 'glass';
  const spotlightSurfaceStyle = {
    '--spotlight-card-surface': isGlass ? 'rgba(11, 9, 22, 0.58)' : '#14121b',
    '--spotlight-card-border': isGlass
      ? 'rgba(255, 255, 255, 0.2)'
      : 'rgba(255, 255, 255, 0.14)',
  } as React.CSSProperties;

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      onClick={() => animateClose()}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-3xl lg:max-w-4xl max-h-[90vh] overflow-y-auto rounded-[24px]"
        onClick={(e) => e.stopPropagation()}
      >
        <SpotlightCard
          theme="dark"
          spotlightColor="rgba(117, 54, 223, 0.25)"
          borderGlow={0.7}
          intensity={0.22}
          spotlightSize={320}
          style={spotlightSurfaceStyle}
          className={`!p-6 sm:!p-8 !rounded-[24px] shadow-2xl ${
            isGlass ? 'backdrop-blur-md' : 'bg-gradient-to-b from-[#1a1820] to-[#121116]'
          }`}
        >
          {isGlass && (
            <GlassSurface
              width="100%"
              height="100%"
              borderRadius={24}
              borderWidth={0.07}
              brightness={30}
              opacity={0.8}
              blur={14}
              backgroundOpacity={0.2}
              saturation={1.45}
              distortionScale={-95}
              className="!absolute !inset-0 !w-full !h-full z-0 pointer-events-none"
            >
              <span className="sr-only">Glass backdrop</span>
            </GlassSurface>
          )}

          <div className="relative z-10 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="font-satoshi text-xl font-bold text-white tracking-tight">
                    {title}
                  </h3>
                  {titleBadge}
                </div>
                <p className="text-xs text-zinc-400 font-satoshi font-medium mt-0.5">{subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => animateClose()}
                aria-label="Close modal"
                className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {children(animateClose)}
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}
