'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { ChevronDown, ChevronUp, GripVertical, Maximize2, Minimize2 } from 'lucide-react';
import { useDashboard } from './dashboard-context';
import { SurfaceBox } from './surface-box';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

interface BentoPanelProps {
  id: string;
  title: string;
  icon: React.ReactNode;
  minimized: boolean;
  onToggleMinimize: () => void;
  isCustomizeMode?: boolean;
  isDragOver?: boolean;
  monitorKey?: string;
  headerActions?: React.ReactNode;
  maximizedContent?: React.ReactNode;
  children: React.ReactNode;
}

export function BentoPanel({
  id,
  title,
  icon,
  minimized,
  onToggleMinimize,
  isCustomizeMode = false,
  isDragOver = false,
  monitorKey,
  headerActions,
  maximizedContent,
  children,
}: BentoPanelProps) {
  const { maximizedToolId, setMaximizedToolId, surfaceMode } = useDashboard();
  const isMaximized = maximizedToolId === id;

  const slotRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const modalBackdropRef = useRef<HTMLDivElement>(null);
  const modalPanelRef = useRef<HTMLDivElement>(null);
  const originRectRef = useRef<DOMRect | null>(null);
  const firstMountRef = useRef(true);
  const prevMonitorRef = useRef(monitorKey);
  const [closingMax, setClosingMax] = useState(false);

  // GSAP Smooth Minimize / Expand
  useIsomorphicLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el || isMaximized) return;

    if (firstMountRef.current) {
      firstMountRef.current = false;
      if (minimized) {
        gsap.set(el, { height: 0, opacity: 0, overflow: 'hidden', display: 'none' });
      } else {
        gsap.set(el, { height: 'auto', opacity: 1, overflow: 'visible', display: 'block' });
      }
      return;
    }

    gsap.killTweensOf(el);

    if (minimized) {
      const startHeight = el.getBoundingClientRect().height || el.scrollHeight;
      gsap.set(el, { height: startHeight, overflow: 'hidden', display: 'block' });
      gsap.to(el, {
        height: 0,
        opacity: 0,
        y: -4,
        duration: 0.32,
        ease: 'power3.inOut',
        onComplete: () => {
          gsap.set(el, { display: 'none' });
        },
      });
    } else {
      gsap.set(el, { display: 'block', overflow: 'hidden', height: 'auto' });
      const targetHeight = el.scrollHeight;
      gsap.fromTo(
        el,
        { height: 0, opacity: 0, y: -4 },
        {
          height: targetHeight,
          opacity: 1,
          y: 0,
          duration: 0.36,
          ease: 'power3.out',
          onComplete: () => {
            gsap.set(el, { height: 'auto', overflow: 'visible' });
          },
        }
      );
    }
  }, [minimized, id, isMaximized]);

  // Subtle GSAP transition when switching active monitor/probe
  useEffect(() => {
    if (prevMonitorRef.current === monitorKey) return;
    prevMonitorRef.current = monitorKey;
    const el = innerRef.current;
    if (!el || minimized) return;
    gsap.killTweensOf(el);
    gsap.fromTo(
      el,
      { opacity: 0.35, y: 8 },
      { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out' }
    );
  }, [monitorKey, minimized]);

  const handleMaximize = () => {
    if (slotRef.current) {
      originRectRef.current = slotRef.current.getBoundingClientRect();
    }
    setClosingMax(false);
    setMaximizedToolId(id);
  };

  const handleRestore = useCallback(() => {
    if (closingMax) return;
    const panel = modalPanelRef.current;
    const backdrop = modalBackdropRef.current;
    const origin = originRectRef.current;

    if (!panel || !backdrop) {
      setMaximizedToolId(null);
      return;
    }

    setClosingMax(true);
    gsap.killTweensOf([panel, backdrop]);

    const currentRect = panel.getBoundingClientRect();
    let dx = 0;
    let dy = 24;
    let sx = 0.94;
    let sy = 0.94;

    if (origin && currentRect.width > 0 && currentRect.height > 0) {
      dx = origin.left + origin.width / 2 - (currentRect.left + currentRect.width / 2);
      dy = origin.top + origin.height / 2 - (currentRect.top + currentRect.height / 2);
      sx = Math.max(0.35, Math.min(1, origin.width / currentRect.width));
      sy = Math.max(0.25, Math.min(1, origin.height / currentRect.height));
    }

    gsap.to(backdrop, { opacity: 0, duration: 0.22, ease: 'power2.in' });
    gsap.to(panel, {
      x: dx,
      y: dy,
      scaleX: sx,
      scaleY: sy,
      opacity: 0,
      duration: 0.26,
      ease: 'power3.in',
      onComplete: () => {
        setClosingMax(false);
        setMaximizedToolId(null);
      },
    });
  }, [closingMax, setMaximizedToolId]);

  useIsomorphicLayoutEffect(() => {
    if (!isMaximized) return;
    const panel = modalPanelRef.current;
    const backdrop = modalBackdropRef.current;
    const origin = originRectRef.current;
    if (!panel || !backdrop) return;

    gsap.killTweensOf([panel, backdrop]);
    gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'power2.out' });

    const targetRect = panel.getBoundingClientRect();
    let fromX = 0;
    let fromY = 24;
    let fromSX = 0.94;
    let fromSY = 0.94;

    if (origin && targetRect.width > 0 && targetRect.height > 0) {
      fromX = origin.left + origin.width / 2 - (targetRect.left + targetRect.width / 2);
      fromY = origin.top + origin.height / 2 - (targetRect.top + targetRect.height / 2);
      fromSX = Math.max(0.35, Math.min(1, origin.width / targetRect.width));
      fromSY = Math.max(0.25, Math.min(1, origin.height / targetRect.height));
    }

    gsap.fromTo(
      panel,
      { x: fromX, y: fromY, scaleX: fromSX, scaleY: fromSY, opacity: 0.3 },
      { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, duration: 0.36, ease: 'power3.out' }
    );
  }, [isMaximized]);

  useEffect(() => {
    if (!isMaximized) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleRestore();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMaximized, handleRestore]);

  const controlBtnClass =
    surfaceMode === 'glass'
      ? 'bg-white/[0.08] hover:bg-white/[0.16] border-white/20 backdrop-blur-md text-zinc-200 hover:text-white'
      : 'bg-[#22202b] hover:bg-[#2c2938] border-white/10 text-zinc-200 hover:text-white';

  return (
    <div
      ref={slotRef}
      className={`flex flex-col w-full transition-colors ${
        isCustomizeMode
          ? `rounded-xl p-1 -m-1 border border-dashed ${
              isDragOver
                ? 'border-purple-400 bg-purple-500/15 ring-2 ring-purple-400/50'
                : 'border-purple-400/40 bg-purple-500/[0.03]'
            }`
          : ''
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {isCustomizeMode && (
            <span
              className="flex items-center justify-center w-6 h-7 rounded-lg bg-purple-500/20 border border-purple-400/40 text-purple-200 cursor-grab active:cursor-grabbing shrink-0"
              title="Drag card to reorder"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </span>
          )}
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-white/[0.07] border border-white/10 text-purple-300 shrink-0">
            {icon}
          </span>
          <h3 className="font-satoshi text-sm sm:text-base font-bold text-white tracking-tight truncate">
            {title}
          </h3>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!minimized && headerActions}
          <button
            type="button"
            onClick={handleMaximize}
            aria-label={`Maximize ${title}`}
            title="Maximize"
            className={`flex items-center justify-center w-7 h-7 rounded-lg border transition-colors cursor-pointer ${controlBtnClass}`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleMinimize}
            aria-label={minimized ? `Expand ${title}` : `Minimize ${title}`}
            title={minimized ? 'Expand' : 'Minimize'}
            className={`flex items-center justify-center w-7 h-7 rounded-lg border transition-colors cursor-pointer ${controlBtnClass}`}
          >
            {minimized ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Animated Body */}
      {isMaximized ? (
        <div className="py-10 text-center font-satoshi font-semibold text-xs text-zinc-400">
          Expanded in full view
        </div>
      ) : (
        <div ref={bodyRef} className="w-full will-change-[height,opacity]">
          <div ref={innerRef} className="pt-4">
            {children}
          </div>
        </div>
      )}

      {/* Maximized Full-Viewport Portal */}
      {isMaximized &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[60]">
            <div
              ref={modalBackdropRef}
              onClick={handleRestore}
              className="fixed inset-0 bg-black/75 backdrop-blur-md"
            />
            <div
              ref={modalPanelRef}
              role="dialog"
              aria-modal="true"
              aria-label={title}
              className="fixed inset-4 sm:inset-8 z-[61] flex flex-col"
            >
              <SurfaceBox
                surfaceMode={surfaceMode}
                borderRadius={22}
                solidClassName="bg-gradient-to-b from-[#1a1820] to-[#121116] border border-white/15 shadow-2xl"
                glassClassName="bg-[#0b0916]/62 border border-white/20 backdrop-blur-md shadow-2xl"
                className="w-full h-full flex flex-col overflow-hidden"
              >
                <div className="w-full h-full flex flex-col p-5 sm:p-7">
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-white/[0.08] border border-white/15 text-purple-300 shrink-0">
                        {icon}
                      </span>
                      <h2 className="font-satoshi text-lg sm:text-xl font-bold text-white tracking-tight truncate">
                        {title}
                      </h2>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {headerActions}
                      <button
                        type="button"
                        onClick={handleRestore}
                        aria-label={`Restore ${title}`}
                        title="Restore (Esc)"
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-satoshi text-xs font-bold transition-colors cursor-pointer ${controlBtnClass}`}
                      >
                        <Minimize2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Restore</span>
                      </button>
                    </div>
                  </div>

                  <div
                    data-lenis-prevent
                    className="flex-1 min-h-0 flex flex-col overflow-y-auto overscroll-contain pt-5 pr-1"
                  >
                    <div className="flex-1 min-h-0 flex flex-col">
                      {maximizedContent ?? children}
                    </div>
                  </div>
                </div>
              </SurfaceBox>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
